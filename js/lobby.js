let ws;
var playerList;
var gameState;
var hotjoin;
var hotjoiningag;
var started = false;
var currentLobbyCode = document.getElementById("lobbycode").innerHTML;
var myRole = document.getElementById("role").innerHTML;
    async function connect() {
        ws = new WebSocket("ws://" + window.location.host + "/ws?lobby=" + currentLobbyCode);

        ws.onopen = async function() {
            console.log("Connected to WebSocket server");
            playerList = await getPlayerList();
            gameState = await getGameState();
            if(gameState.Started == true){
                hotjoin = true;
                if(gameState.CurrentGag != -1){
                    hotjoiningag = true;
                }
                await startGame();
            }
            buildPlayerTable(playerList)
            sendMessage("PLAYER_JOIN_GAME", name)
        };

        ws.onmessage = async function(event) {
            try{
                const message = JSON.parse(event.data);
                //REMEMBER: functions that are just their name also send the websocket message.
                //make sure to use the "actually" functions in the websocket to not send messages
                //back and forth forever
                switch(message.Action){
                    case "PLAYER_JOIN_GAME":
                        playerList = await getPlayerList();
                        buildPlayerTable(playerList);
                        if(myRole == "spectator" && started == true){
                            let g = await getPlayerList();
                            spectatorBuildPlayerPointsTable(g);
                        }
                        break;
                    case "HOST_START_GAME":
                        startGame();
                        break;
                    case "HOST_LOAD_GAG":
                        loadGag(message.Payload)
                        break;
                    case "PLAYER_BUZZ":
                        rankBuzzes(message.Payload)
                        break;
                    case "HOST_ADVANCE_GAG":
                        gag.actuallyAdvanceGag();
                        break;
                    case "HOST_END_GAG":
                        gag.actuallyEnd();
                        break;
                    case "HOST_ADD_PLAYER_POINTS":
                        playerList = await getPlayerList();
                        buildPlayerPointsTable(playerList);
                        break;
                    case "PLAYER_CHANGE_ROLE":
                        playerList = await getPlayerList();
                        buildPlayerTable(playerList);
                        break;
                    case "HANDLE_GAG_SIGNAL":
                        gag.handleGagSignal(payload);
                }
            } catch (err){
                console.error("Failed to parse network message:", err)
            }
        };

        ws.onclose = function() {
            console.log("WebSocket connection closed, retrying...");
            setTimeout(connect, 1000); // Reconnect after 1 second
        };

        ws.onerror = function(error) {
            console.error("WebSocket error:", error);
        };
    }
    
    function sendMessage(action, payload) {
        if(ws && ws.readyState === WebSocket.OPEN){
            ws.send(JSON.stringify({Action: action, Payload: payload}));
        }
    }
    

    connect();

//get da player list
async function getPlayerList(){
    let result = await fetch("/playerList", {
        method: "GET",
        headers: {
            "Lobby-Code": currentLobbyCode
        }
    })
    let response = await result.json();
    return response;
}

async function startGame(){
    await loadNewPageInLobby("/game")
    let scriptToLoad = "/game.js"
    permanentGameScriptElement = document.createElement("script");
    permanentGameScriptElement.src = scriptToLoad + "?code=" + currentLobbyCode;
    document.body.appendChild(permanentGameScriptElement);
    started = true;
}

async function doStartGame(){
    sendMessage("HOST_START_GAME", "");
    startGame();
}

async function buildPlayerTable(list){
    let table = "<tr><th>Players:</th><th>Role:</th></tr>";
    for (const n of list){
        let t = JSON.parse(n)
        table += "<tr><td>" + t.Name + "</td><td>  " + t.Clienttype + "  </td></tr>"
    }
    if (document.body.contains(document.getElementById("playersTable"))){
        document.getElementById("playersTable").innerHTML = table;
    }
    
}

async function changeRole(){
    if (myRole == "host")
    {
        console.log("How?")
    }
    else if(myRole == "player"){
        let result = await fetch("/changerole", {
        method: "GET",
        headers: {
            "Lobby-Code": currentLobbyCode
        }
    })
    let response = await result.json();
    console.log(response);
    sendMessage("PLAYER_CHANGE_ROLE", "");
    myRole = "spectator";
    document.getElementById("role").innerHTML = "spectator";
    document.getElementById("role").innerHTML = "player";
    document.getElementById("changeRoleButton").disabled = true;
    document.getElementById("changeRoleButton").style.backgroundColor = "Red";
    setTimeout(() => {
        if(document.body.contains(document.getElementById("changeRoleButton"))){
            document.getElementById("changeRoleButton").disabled = false;
            document.getElementById("changeRoleButton").style.backgroundColor = "Blue";
        }
    }, 5000);
    playerList = await getPlayerList()
    buildPlayerTable(playerList);
    }
    else if(myRole == "spectator"){
        let result = await fetch("/changerole", {
        method: "GET",
        headers: {
            "Lobby-Code": currentLobbyCode
        }
    })
    let response = await result.json();
    console.log(response);
    sendMessage("PLAYER_CHANGE_ROLE", "");
    myRole = "player";
    document.getElementById("role").innerHTML = "player";
    document.getElementById("changeRoleButton").disabled = true;
    document.getElementById("changeRoleButton").style.backgroundColor = "Red";
    setTimeout(() => {
        if(document.body.contains(document.getElementById("changeRoleButton"))){
            document.getElementById("changeRoleButton").disabled = false;
            document.getElementById("changeRoleButton").style.backgroundColor = "Blue";
        }
    }, 5000);
    playerList = await getPlayerList();
    buildPlayerTable(playerList);
    }
    else{
        console.log("Player is somehow not a player, spectator, or host.");
    }
}

async function getGameState(){
    let result = await fetch("/gamestate", {
        method: "GET",
        headers: {
            "Lobby-Code": currentLobbyCode
        }
    });
    let response = await result.json();
    return response;
}