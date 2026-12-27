package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"encoding/xml"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"

	"github.com/gorilla/websocket"
)

type Player struct {
	SessionID  string
	Name       string
	Points     int
	Clienttype string
	Color      string
}

type Lobby struct {
	Code       string
	Slots      [16]*Player
	Gamemode   Game
	CurrentGag *Gag
	Started    bool
	sockets    map[*websocket.Conn]bool
	broadcast  chan BroadcastMessage
	mu         sync.Mutex
}

type BroadcastMessage struct {
	Payload []byte
	Sender  *websocket.Conn
}

func getLobby(code string) *Lobby {
	coordinator.mu.Lock()
	defer coordinator.mu.Unlock()

	lobby, exists := coordinator.lobbies[code]
	if exists {
		return lobby
	} else {
		return nil
	}
}

func (l *Lobby) getPlayerList() []string {
	list := []string{}
	type truncPlayer struct {
		Name       string
		Clienttype string
		Points     int
	}
	for _, p := range l.Slots {

		if p == nil {
			continue
		}
		tp := truncPlayer{
			Name:       p.Name,
			Clienttype: p.Clienttype,
			Points:     p.Points,
		}
		jsonBytes, err := json.Marshal(tp)
		if err != nil {
			log.Printf("Error encoding player?")
			continue
		}
		list = append(list, string(jsonBytes))
	}
	return list
}

func (l *Lobby) getGameBoardData() []string {
	list := []string{}
	for _, g := range l.Gamemode.GagList {
		if g.PointValue == 0 {
			continue
		}
		jsonBytes, err := json.Marshal(g)
		if err != nil {
			fmt.Print("GAG NUMBER: " + strconv.Itoa(g.GagId) + " BE BUSTED")
			continue
		}
		list = append(list, string(jsonBytes))
	}
	return list
}

func (l *Lobby) getPlayerRole(sessionID string) string {
	for _, slot := range l.Slots {
		if slot != nil && slot.SessionID == sessionID {
			return slot.Clienttype
		}
	}
	return ""
}

type Game struct { //games are a set of gags and pages
	Name    string
	Page    string //html path of the main page for the game
	PageJs  string
	State   [256]bool //set game flags here.
	GagList []Gag
}

func getPlaceholderGame() Game {
	gags, err := GetAllGags()
	if err != nil {
		panic("Failed to load gags!" + err.Error())
	}
	g := Game{
		Name:    "GeoParty",
		Page:    "html/defaultboard.html",
		PageJs:  "js/ingame.js",
		State:   [256]bool{},
		GagList: gags,
	}
	return g
}

func getPlaceholderGag(i int, category string, pointvalue int) Gag {
	g := Gag{
		gagType:     "gags/html/question.html",
		jsFile:      "gags/js/question.js",
		controlType: "widgets/html/buzzer.html",
		controlJS:   "widgets/js/buzzer.js",
		gagData:     "{ \"Question\": \"What's the deal with airline food?\", \"Answer\": \"It flies right through you.\"}",
		GagId:       i,
		gagHandler:  question,
		Category:    category,
		PointValue:  pointvalue,
		State:       0,
		IsHidden:    false,
	}
	return g
}

func getPlaceholderHiddenGag(i int, category string, pointvalue int) Gag {
	g := Gag{
		gagType:     "gags/html/question.html",
		jsFile:      "gags/js/question.js",
		controlType: "widgets/html/buzzer.html",
		controlJS:   "widgets/js/buzzer.js",
		gagData:     "{ \"Question\": \"What's the deal with airline food?\", \"Answer\": \"It flies right through you.\"}",
		GagId:       i,
		gagHandler:  question,
		Category:    category,
		PointValue:  pointvalue,
		State:       0,
		IsHidden:    true,
	}
	return g
}

type Gag struct {
	//html for gag
	gagType string
	//jsfile for gag
	jsFile string
	//specifies which control module to use.
	controlType string
	controlJS   string
	//flags and such
	gagData string
	//by default, gags will check the flag with their gagID. max 256 gags.
	GagId int
	//handles replacements for the gag
	gagHandler func(s string, d string) string
	Category   string
	PointValue int
	//gag state starts at 0, advances as host wills it to update elements on page.
	State    int
	IsHidden bool
}

const gagListPath = "gags/xml/gaglist.xml"

// Intermediary struct used ONLY by the XML parser to ingest data safely
type xmlGag struct {
	GagId       int    `xml:"GagId"`
	Category    string `xml:"Category"`
	PointValue  int    `xml:"PointValue"`
	GagType     string `xml:"gagType"`
	JsFile      string `xml:"JsFile"`
	ControlType string `xml:"ControlType"`
	ControlJS   string `xml:"ControlJS"`
	GagData     string `xml:"GagData"`
	GagHandler  string `xml:"GagHandler"`
	IsHidden    bool   `xml:"IsHidden"`
}

// Container structure for unmarshalling the XML root element
type xmlGagsRoot struct {
	XMLName xml.Name `xml:"Gags"`
	Gags    []xmlGag `xml:"Gag"`
}

// Reads disk data, processes intermediary structs, and outputs secure runtime Gag components
func loadAllGagsFromDisk() ([]Gag, error) {
	file, err := os.Open(gagListPath)
	if err != nil {
		return nil, fmt.Errorf("failed to open gaglist xml: %w", err)
	}
	defer file.Close()

	data, err := io.ReadAll(file)
	if err != nil {
		return nil, fmt.Errorf("failed to read xml file: %w", err)
	}

	var root xmlGagsRoot
	if err := xml.Unmarshal(data, &root); err != nil {
		return nil, fmt.Errorf("failed to parse xml contents: %w", err)
	}

	// Translate the visible XML elements into your secure unexported Gag struct list
	gags := make([]Gag, len(root.Gags))
	for i, xGag := range root.Gags {
		gags[i] = Gag{
			gagType:     xGag.GagType,
			jsFile:      xGag.JsFile,
			controlType: xGag.ControlType,
			controlJS:   xGag.ControlJS,
			gagData:     xGag.GagData,
			GagId:       xGag.GagId,
			Category:    xGag.Category,
			PointValue:  xGag.PointValue,
			State:       0, // Starts at zero naturally
			IsHidden:    xGag.IsHidden,
		}

		// Pull function logic safely out of your string map registry
		if handler, exists := HandlerRegistry[xGag.GagHandler]; exists {
			gags[i].gagHandler = handler
		}
	}

	return gags, nil
}

// Function 1: Gets all gags as a single list slice
func GetAllGags() ([]Gag, error) {
	return loadAllGagsFromDisk()
}

// Function 2: Locates and maps a single gag by its unique target GagId
func GetGagById(gagId int) (Gag, error) {
	gags, err := loadAllGagsFromDisk()
	if err != nil {
		return Gag{}, err
	}

	for _, gag := range gags {
		if gag.GagId == gagId {
			return gag, nil
		}
	}

	return Gag{}, errors.New("requested gag ID not found within list configuration")
}

var HandlerRegistry = map[string]func(string, string) string{
	"default":             doNothing,
	"question":            question,
	"imagequestion":       imagequestion,
	"doublequestion":      doublequestion,
	"doubleimagequestion": doubleimagequestion,
}

// put gaghandlers here
func doNothing(s string, d string) string {
	return s
}

func question(s string, d string) string {
	var data map[string]any
	err := json.Unmarshal([]byte(d), &data)
	if err != nil {
		fmt.Println("Error parsin JSON:", err)
		return "Error parsin JSON"
	}
	question, ok := data["Question"].(string)
	if ok == false {
		fmt.Println("Error parsin JSON")
		return "Error parsin JSON"
	}
	answer, oktwo := data["Answer"].(string)
	if oktwo == false {
		fmt.Println("Error parsin JSON")
		return "Error parsin JSON"
	}
	processedHTML := strings.Replace(s, "{{.question}}", question, -1)
	processedHTML = strings.Replace(processedHTML, "{{.answer}}", answer, -1)
	return processedHTML
}

func doublequestion(s string, d string) string {
	var data map[string]any
	err := json.Unmarshal([]byte(d), &data)
	if err != nil {
		fmt.Println("Error parsin JSON:", err)
		return "Error parsin JSON"
	}
	question, ok := data["Question"].(string)
	if ok == false {
		fmt.Println("Error parsin JSON")
		return "Error parsin JSON"
	}
	answer, oktwo := data["Answer"].(string)
	if oktwo == false {
		fmt.Println("Error parsin JSON")
		return "Error parsin JSON"
	}
	daily, okthree := data["Daily"].(string)
	if okthree == false {
		fmt.Println("Error parsin JSON")
		return "Error parsin JSON"
	}
	processedHTML := strings.Replace(s, "{{.question}}", question, -1)
	processedHTML = strings.Replace(processedHTML, "{{.answer}}", answer, -1)
	processedHTML = strings.Replace(processedHTML, "{{.daily}}", daily, -1)
	return processedHTML
}

func imagequestion(s string, d string) string {
	var data map[string]any
	err := json.Unmarshal([]byte(d), &data)
	if err != nil {
		fmt.Println("Error parsin JSON:", err)
		return "Error parsin JSON"
	}
	question, ok := data["Question"].(string)
	if ok == false {
		fmt.Println("Error parsin JSON")
		return "Error parsin JSON"
	}
	answer, oktwo := data["Answer"].(string)
	if oktwo == false {
		fmt.Println("Error parsin JSON")
		return "Error parsin JSON"
	}
	image, okthree := data["Image"].(string)
	if okthree == false {
		fmt.Println("Error parsin JSON")
		return "Error parsin JSON"
	}
	processedHTML := strings.Replace(s, "{{.question}}", question, -1)
	processedHTML = strings.Replace(processedHTML, "{{.answer}}", answer, -1)
	processedHTML = strings.Replace(processedHTML, "{{.image}}", image, -1)
	return processedHTML
}

func doubleimagequestion(s string, d string) string {
	var data map[string]any
	err := json.Unmarshal([]byte(d), &data)
	if err != nil {
		fmt.Println("Error parsin JSON:", err)
		return "Error parsin JSON"
	}
	question, ok := data["Question"].(string)
	if ok == false {
		fmt.Println("Error parsin JSON")
		return "Error parsin JSON"
	}
	answer, oktwo := data["Answer"].(string)
	if oktwo == false {
		fmt.Println("Error parsin JSON")
		return "Error parsin JSON"
	}
	image, okthree := data["Image"].(string)
	if okthree == false {
		fmt.Println("Error parsin JSON")
		return "Error parsin JSON"
	}
	daily, okfour := data["Daily"].(string)
	if okfour == false {
		fmt.Println("Error parsin JSON")
		return "Error parsin JSON"
	}
	processedHTML := strings.Replace(s, "{{.question}}", question, -1)
	processedHTML = strings.Replace(processedHTML, "{{.answer}}", answer, -1)
	processedHTML = strings.Replace(processedHTML, "{{.image}}", image, -1)
	processedHTML = strings.Replace(processedHTML, "{{.daily}}", daily, -1)
	return processedHTML
}

var coordinator = &GameCoordinator{
	lobbies: make(map[string]*Lobby),
}

// Upgrader is used to upgrade HTTP connections to WebSocket connections.
var upgrader = websocket.Upgrader{
	ReadBufferSize:  1024,
	WriteBufferSize: 1024,
	CheckOrigin: func(r *http.Request) bool {
		return true
	},
	Subprotocols: []string{},
}

type GameCoordinator struct {
	mu      sync.Mutex
	lobbies map[string]*Lobby
}

func check(e error) {
	if e != nil {
		fmt.Printf("We have encountered an error:")
		panic(e)
	}

}

// give dem cookies
func ensureSession(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		cookie, err := r.Cookie("geoparty_session")
		if err != nil || cookie.Value == "" { //check if cookie exists
			garbobyteArray := make([]byte, 16) //if not make some garbo and make a cookie from it.
			rand.Read(garbobyteArray)
			sessionID := hex.EncodeToString(garbobyteArray)
			cookie = &http.Cookie{
				Name:     "geoparty_session",
				Value:    sessionID,
				Path:     "/",
				HttpOnly: true,
				SameSite: http.SameSiteLaxMode,
			}
			http.SetCookie(w, cookie)
			r.AddCookie(cookie)
		}

		next.ServeHTTP(w, r)
	})
}

// just handles the main page
func index(w http.ResponseWriter, req *http.Request) {
	fmt.Fprintf(w, "%s", string(readHtmlPage("html/index.html")))
}

func indexjs(w http.ResponseWriter, req *http.Request) {
	w.Header().Set("Content-Type", "application/javascript")
	fmt.Fprintf(w, "%s", string(readHtmlPage("js/index.js")))
}
func mainpagejs(w http.ResponseWriter, req *http.Request) {
	w.Header().Set("Content-Type", "application/javascript")
	fmt.Fprintf(w, "%s", string(readHtmlPage("js/mainpage.js")))
}
func lobbyjs(w http.ResponseWriter, req *http.Request) {
	w.Header().Set("Content-Type", "application/javascript")
	fmt.Fprintf(w, "%s", string(readHtmlPage("js/lobby.js")))
}
func mainPage(w http.ResponseWriter, req *http.Request) {
	w.Header().Set("X-Load-Script", "/mainpage.js")
	fmt.Fprintf(w, "%s", string(readHtmlPage("html/mainpage.html")))
}
func css(w http.ResponseWriter, req *http.Request) {
	w.Header().Set("Content-Type", "text/css")
	fmt.Fprintf(w, "%s", string(readHtmlPage("css/style.css")))
}

func playerList(w http.ResponseWriter, req *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	lobbycode := req.Header.Get("Lobby-Code")
	if len(lobbycode) != 0 {
		l := getLobby(lobbycode)
		if l != nil {
			jsonData, err := json.Marshal(l.getPlayerList())
			if err == nil {
				w.Write(jsonData)
			}
		}
	}
}
func getGame(w http.ResponseWriter, req *http.Request) {
	lobbycode := req.Header.Get("Lobby-Code")
	if len(lobbycode) != 0 {
		l := getLobby(lobbycode)
		if l != nil {
			g := l.Gamemode.Page
			w.Write(readHtmlPage(g))
		}
	}
}

func getGameState(w http.ResponseWriter, req *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	lobbycode := req.Header.Get("Lobby-Code")
	if len(lobbycode) != 0 {
		l := getLobby(lobbycode)
		if l != nil {
			started := l.Started
			cgag := -1
			state := -1
			gameflags := [256]bool{}
			if started == true && l.CurrentGag != nil {
				cgag = l.CurrentGag.GagId
				state = l.CurrentGag.State
				gameflags = l.Gamemode.State
			} else if started == true {
				gameflags = l.Gamemode.State
			}
			type GameState struct {
				Started    bool
				CurrentGag int
				State      int
				Flags      [256]bool
			}
			g := GameState{
				Started:    started,
				CurrentGag: cgag,
				State:      state,
				Flags:      gameflags,
			}

			s, err := json.Marshal(g)
			if err == nil {
				w.Write(s)
			}

		}
	}
}

func getGameJS(w http.ResponseWriter, req *http.Request) {
	w.Header().Set("Content-Type", "application/javascript")
	lobbycode := req.URL.Query().Get("code")
	if len(lobbycode) != 0 {
		l := getLobby(lobbycode)
		if l != nil {
			g := l.Gamemode.PageJs
			w.Write(readHtmlPage(g))
		}
	}
}

func gameBoardData(w http.ResponseWriter, req *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	lobbycode := req.Header.Get("Lobby-Code")
	if len(lobbycode) != 0 {
		l := getLobby(lobbycode)
		if l != nil {
			jsonData, err := json.Marshal(l.getGameBoardData())
			if err == nil {
				w.Write(jsonData)
			}
		}
	}
}

func playerChangeRole(w http.ResponseWriter, req *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	lobbycode := req.Header.Get("Lobby-Code")
	sessionId := getSessionID(req)
	if len(lobbycode) != 0 {
		l := getLobby(lobbycode)
		if l != nil {
			for _, p := range l.Slots {
				if p == nil {
					continue
				}
				if p.SessionID == sessionId {
					switch p.Clienttype {
					case "spectator":
						p.Clienttype = "player"
						w.Write([]byte("true"))
					case "player":
						p.Clienttype = "spectator"
						w.Write([]byte("true"))
					default:
						print("Player is somehow not a spectator or player.")
						w.Write([]byte("false"))
					}
				}
			}
		}
	}
}

func getGag(w http.ResponseWriter, req *http.Request) {
	lobbycode := req.Header.Get("Lobby-Code")
	gagid, err := strconv.Atoi(req.Header.Get("GagID"))
	sessionId := getSessionID(req)
	if len(lobbycode) != 0 && err == nil {
		l := getLobby(lobbycode)
		if l != nil {
			g := l.Gamemode.GagList[gagid]
			gagpage := string(readHtmlPage(g.gagType))
			role := l.getPlayerRole(sessionId)
			switch role {
			case "player":
				if g.controlType != "none" {
					gagpage += string(readHtmlPage(g.controlType))
				}

			case "host":
				hbuttons := string(readHtmlPage("widgets/html/hostGagButtons.html"))
				buttonstring := ""
				for _, p := range l.Slots {
					if p == nil {
						continue
					}
					if p.Clienttype == "host" || p.Clienttype == "spectator" {
						continue
					}
					buttonstring += `<button onClick = "selectPlayer('` + p.Name + `')" class = "pointbutton">` + p.Name + "</button>"
				}
				hbuttons = strings.Replace(hbuttons, "{{.playerButtons}}", buttonstring, 1)
				gagpage += hbuttons
			}
			w.Header().Set("X-Load-Script", "/gagjs.js")
			processedPage := g.gagHandler(gagpage, g.gagData)
			fmt.Fprintf(w, "%s", processedPage)
		}
	}
}

func getGagJS(w http.ResponseWriter, req *http.Request) {
	w.Header().Set("Content-Type", "application/javascript")
	lobbycode := req.URL.Query().Get("code")
	stringgagid := req.URL.Query().Get("gagid")
	gagid, err := strconv.Atoi(stringgagid)
	if len(lobbycode) != 0 && err == nil {
		l := getLobby(lobbycode)
		if l != nil {
			g := l.Gamemode.GagList[gagid]
			gagjs := string(readHtmlPage(g.jsFile)) + "\n"
			gagjs += string(readHtmlPage(g.controlJS))

			processedJs := strings.Replace(gagjs, `"{{.gagid}}"`, strconv.Itoa(g.GagId), -1)
			processedJs = strings.Replace(processedJs, `"{{.pointvalue}}"`, strconv.Itoa(g.PointValue), -1)
			fmt.Fprintf(w, "%s", processedJs)
		}
	}
}

func main() {
	fmt.Print("Starting Server...\n")
	mux := http.NewServeMux() //serves da pages

	fs := http.FileServerFS(os.DirFS("static")) //fileserver

	mux.Handle("GET /static/", http.StripPrefix("/static/", fs))

	mux.Handle("/index", ensureSession(http.HandlerFunc(index)))
	mux.Handle("/", ensureSession(http.HandlerFunc(index)))
	mux.Handle("/index.js", http.HandlerFunc(indexjs))
	mux.Handle("/css", http.HandlerFunc(css))
	mux.Handle("/join", ensureSession(http.HandlerFunc(joinLobbyHandler)))
	mux.Handle("/mainpage", http.HandlerFunc(mainPage))
	mux.Handle("/lobby.js", http.HandlerFunc(lobbyjs))
	mux.Handle("/mainpage.js", http.HandlerFunc(mainpagejs))
	mux.Handle("/playerList", http.HandlerFunc(playerList))
	mux.Handle("/createLobby", ensureSession(http.HandlerFunc(createLobbyHandler)))
	mux.Handle("/ws", http.HandlerFunc(wsHandler))
	mux.Handle("/vomit", ensureSession(http.HandlerFunc(vomitLobbiesHandler)))
	mux.Handle("/game", ensureSession(http.HandlerFunc(getGame)))
	mux.Handle("/gameboarddata", http.HandlerFunc(gameBoardData))
	mux.Handle("/game.js", ensureSession(http.HandlerFunc(getGameJS)))
	mux.Handle("/gagjs.js", ensureSession(http.HandlerFunc(getGagJS)))
	mux.Handle("/gagpage", ensureSession(http.HandlerFunc(getGag)))
	mux.Handle("/changerole", ensureSession(http.HandlerFunc(playerChangeRole)))
	mux.Handle("/gamestate", ensureSession(http.HandlerFunc(getGameState)))
	fmt.Print("Server ready (Probably)")
	http.ListenAndServe(":8090", mux)

}

// Path needs to be "foldername/file", don't put a slash before folder name.
func readHtmlPage(f string) []byte {
	path := filepath.Join(f)
	//fmt.Printf("%s", "User is accessing: "+path+"\n")
	dat, err := os.ReadFile(path)
	check(err)
	return dat

}

func createLobby() *Lobby {
	garbobyteArray := make([]byte, 2) //make some garbo for the room code
	rand.Read(garbobyteArray)
	lobbyCode := hex.EncodeToString(garbobyteArray)
	lobbyCode = strings.ToUpper(lobbyCode)
	coordinator.mu.Lock()
	defer coordinator.mu.Unlock()
	newlobby := &Lobby{
		Code:      lobbyCode,
		Gamemode:  getPlaceholderGame(),
		sockets:   make(map[*websocket.Conn]bool),
		broadcast: make(chan BroadcastMessage),
	}

	coordinator.lobbies[lobbyCode] = newlobby
	return newlobby
}

// Helper to easily grab the session string in any handler
func getSessionID(r *http.Request) string {
	cookie, _ := r.Cookie("geoparty_session")
	return cookie.Value
}

// returns true on success
func joinLobby(lobby *Lobby, sessionID string, name string) (bool, string) {

	// 0. Check if someone else in the lobby has my name already.
	for _, slot := range lobby.Slots {
		if slot != nil {
			if slot.Name == name && slot.SessionID != sessionID {
				return false, "That name is already taken."
			}
		}
	}
	// 1. Check Reconnection: Is this SessionID already occupying a slot?
	for _, slot := range lobby.Slots {
		if slot != nil && slot.SessionID == sessionID {
			slot.Name = name
			fmt.Printf("%s", name+" rejoined"+"\n")
			return true, "success"
		}
	}
	// 2. New Connection: Find an empty slot
	for i, slot := range lobby.Slots {
		if slot == nil && i == 0 {
			lobby.Slots[i] = &Player{
				SessionID:  sessionID,
				Name:       name,
				Points:     0,
				Clienttype: "host",
			}
			return true, "success"
		} else if slot == nil {
			lobby.Slots[i] = &Player{
				SessionID:  sessionID,
				Name:       name,
				Points:     0,
				Clienttype: "player",
			}
			return true, "success"
		}
	}
	return false, "Failed to connect to lobby."

}

// Route handler: /join?code=JEOP&name=Bob
func joinLobbyHandler(w http.ResponseWriter, r *http.Request) {
	sessionID := getSessionID(r)

	code := r.URL.Query().Get("code")
	name := r.URL.Query().Get("name")

	coordinator.mu.Lock()
	defer coordinator.mu.Unlock()

	lobby, exists := coordinator.lobbies[code]
	if !exists {
		errorpage := readHtmlPage("html/errorpage.html")
		processederrorpage := strings.Replace(string(errorpage), `{{.error}}`, "Lobby does not exist.", -1)
		http.Error(w, processederrorpage, http.StatusConflict)
		return
	}
	status, response := joinLobby(lobby, sessionID, name)
	//true == we joined the lobby

	if status == true { //todo add logic for hotjoining.
		w.Header().Set("X-Load-Script", "/lobby.js")
		fmt.Fprintf(w, "%s", getLobbyHTML(lobby, sessionID))
		return
	} else {
		errorpage := readHtmlPage("html/errorpage.html")
		processederrorpage := strings.Replace(string(errorpage), `{{.error}}`, response, -1)
		http.Error(w, processederrorpage, http.StatusConflict)
		return
	}

}

// Route handler: /createLobby?name=Bob
func createLobbyHandler(w http.ResponseWriter, r *http.Request) {
	fmt.Print("Trying to create lobby. \n")
	sessionID := getSessionID(r)

	name := r.URL.Query().Get("name")

	lobby := createLobby()
	go handleMessages(lobby)
	fmt.Print("Lobby code is: " + lobby.Code + "\n")
	status, response := joinLobby(lobby, sessionID, name)
	fmt.Print("Status of trying to join lobby is: " + strconv.FormatBool(status) + "\n")
	//true == we joined the lobby
	if status == true { //todo add the actual game page
		w.Header().Set("X-Load-Script", "/lobby.js")
		fmt.Fprintf(w, "%s", getLobbyHTML(lobby, sessionID))
		return
	}
	errorpage := readHtmlPage("/html/errorpage.html")
	processederrorpage := strings.Replace(string(errorpage), `{{.error}}`, response, -1)
	http.Error(w, processederrorpage, http.StatusConflict)
}

func wsHandler(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		fmt.Println("Error upgrading:", err)
		return
	}
	defer conn.Close()
	lobbycode := r.URL.Query().Get("lobby")
	coordinator.mu.Lock()
	lobby, exists := coordinator.lobbies[lobbycode]
	coordinator.mu.Unlock()
	if !exists {
		return
	}

	lobby.mu.Lock()
	lobby.sockets[conn] = true
	lobby.mu.Unlock()

	for {
		_, message, err := conn.ReadMessage()
		if err != nil {
			lobby.mu.Lock()
			delete(lobby.sockets, conn)
			lobby.mu.Unlock()
			break
		}
		b := BroadcastMessage{
			Payload: message,
			Sender:  conn,
		}
		lobby.broadcast <- b
	}
}

func handleMessages(l *Lobby) {
	for {
		// Grab the next message from the broadcast channel
		message := <-l.broadcast

		// Send the message to all connected clients
		l.mu.Lock()
		fmt.Printf("%s", "Trying to send websocket message:"+string(message.Payload)+"\n")
		readMessages(l, message.Payload)
		for client := range l.sockets {
			//don't send message back to client who sent it.
			if client == message.Sender {
				continue
			}
			err := client.WriteMessage(websocket.TextMessage, message.Payload)
			if err != nil {
				client.Close()
				delete(l.sockets, client)
			}
		}

		l.mu.Unlock()
	}
}

func readMessages(l *Lobby, m []byte) {
	var dat map[string]any
	err := json.Unmarshal(m, &dat)
	if err == nil {
		payload := dat["Payload"]
		switch dat["Action"] {
		case "HOST_START_GAME":
			l.Started = true
		case "HOST_LOAD_GAG":
			switch p := payload.(type) {
			case string:
				id, err := strconv.Atoi(p)
				if err == nil {
					l.CurrentGag = &l.Gamemode.GagList[id]
				}
			case float64:
				id := int(payload.(float64))
				l.CurrentGag = &l.Gamemode.GagList[id]
			default:
				println("Why is the host loading a gag that is neither text nor number?")
			}
		case "HOST_END_GAG":
			l.Gamemode.State[l.CurrentGag.GagId] = true
			l.CurrentGag = nil
		case "HOST_ADD_PLAYER_POINTS":
			var rawdat map[string]json.RawMessage
			err := json.Unmarshal(m, &rawdat)
			var payloadstruc struct {
				Player string  `json:"Player"`
				Points float64 `json:"Points"`
			}

			if err == nil {
				if errtwo := json.Unmarshal(rawdat["Payload"], &payloadstruc); errtwo != nil {
					log.Printf("Invalid payload for HOST_ADD_PLAYER_POINTS: %v", err)
					return
				}
				n := payloadstruc.Player
				pointstoaward := payloadstruc.Points
				for _, player := range l.Slots {
					if player == nil {
						continue
					}
					if player.Name == n {
						player.Points += int(pointstoaward)
					}
				}

			}
		case "HOST_ADVANCE_GAG":
			l.CurrentGag.State += 1
		}

	} else {
		println("Websocket message screwed up: " + string(m) + err.Error())
	}
}

func getLobbyHTML(l *Lobby, sessionID string) string {
	htmlContent := ""
	processedHTML := ""
	role := l.getPlayerRole(sessionID)
	if role == "host" {
		htmlContent = string(readHtmlPage("html/lobby.html"))
		hostButtons := string(readHtmlPage("widgets/html/hostLobbyButtons.html"))
		processedHTML = strings.Replace(htmlContent, "{{.LobbyCode}}", l.Code, -1)
		processedHTML = strings.Replace(processedHTML, "{{.role}}", role, -1)
		processedHTML = strings.Replace(processedHTML, "{{.hostControls}}", hostButtons, -1)
	} else {
		htmlContent = string(readHtmlPage("html/lobby.html"))
		playerButtons := string(readHtmlPage("widgets/html/playerLobbyButtons.html"))
		processedHTML = strings.Replace(htmlContent, "{{.LobbyCode}}", l.Code, -1)
		processedHTML = strings.Replace(processedHTML, "{{.role}}", role, -1)
		processedHTML = strings.Replace(processedHTML, "{{.hostControls}}", playerButtons, -1)
	}
	return processedHTML
}

func vomitLobbiesHandler(w http.ResponseWriter, r *http.Request) {
	coordinator.mu.Lock()
	defer coordinator.mu.Unlock()
	payload, _ := json.MarshalIndent(coordinator.lobbies, "", "   ")
	fmt.Fprintf(w, "%s", payload)
}

//to implement:
/*
gags
*/
