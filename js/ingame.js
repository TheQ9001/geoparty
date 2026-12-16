var selectedplayer = "";
var tableData
var gag = { //these are duplicated so that the host can run them with a network message attached
    advanceGag: async () => {},
    actuallyAdvanceGag: async () => {},
    end: async () => {},
    actuallyEnd: async () => {},
    awardPoints: async () => {},
    actuallyAwardPoints: async () => {},
    sendGagSignal: async () => {},
    handleGagSignal: async () => {},
};
var ding = new Audio("/static/audio/ding.mp3");
var GagFlags = Array(256).fill(false);
async function loadGagJs(gagid){
    if(scriptElement){
            scriptElement.remove();
        }
        if(typeof window.currentScriptCleanup === "function"){
            try{
                window.currentScriptCleanup();
            }
            catch(err){
                console.error("Error during script cleanup: ", err)
            }
            window.currentScriptCleanup = null;
        }
        scriptElement = document.createElement("script");
        scriptElement.src = "/gagjs.js" + "?code=" + currentLobbyCode + "&gagid=" + gagid;
        document.body.appendChild(scriptElement);
        
    }

async function makeTable(){ 
    let result = await fetch("/gameboarddata", {
        method: "GET",
        headers: {
            "Lobby-Code": currentLobbyCode
        }
    })
    let response = await result.json();
    tableData = response;
    var categorylist = [];
    var pointlist = [];
    var tagtype;
    if (myRole == "host"){
        tagtype = "a"
    }
    else{
        tagtype = "span"
    }
    for(each of response){
        let e = JSON.parse(each)
        if(!categorylist.includes(e.Category) && e.IsHidden == false)
        {
            categorylist.push(e.Category)
        }
        if(!pointlist.includes(e.PointValue) && e.IsHidden == false)
        {
            pointlist.push(e.PointValue)
        }
    }
    pointlist.sort((a, b) => a - b); 
    let resultingHTML = ""
    resultingHTML += "<tr>"
    for (header of categorylist){
        resultingHTML += "<th>" + header + "</th>"
    }
    resultingHTML += "</tr>"
    for(pointrow of pointlist)
    {
        resultingHTML += "<tr>";
        for (category of categorylist){
            let pointValueForRow = "";
            //thingy = gag
            for(thingy of response){ //search for category + pointvalue matchup
                g = JSON.parse(thingy);
                if(pointValueForRow == "" && g.Category == category && g.PointValue == pointrow && g.IsHidden == false){
                    //if it has not been done before
                    if(!GagFlags[g.GagId]){
                        pointValueForRow = "<td><" + tagtype + ` onClick="hostLoadGag(` + g.GagId + `); ">` + g.PointValue + `
                                            </` + tagtype + `>
                                        </td>`;
                    }
                    else{
                        pointValueForRow = `<td><span style = "border:none;"></span></td>`
                    }
                }
                else if(pointValueForRow != "" && g.Category == category && g.PointValue == pointrow){
                    console.log("More than one gag for the same point value in the same category! Please fix!")
                }

            }
            if(pointValueForRow == ""){
                pointValueForRow = "<td></td>";
            }
            resultingHTML += pointValueForRow;
        }
        resultingHTML += "</tr>";
    }
    document.getElementById("gameboard").innerHTML = resultingHTML;
    document.getElementById("gameboard").style.display = "table";
    document.getElementById("gagdisplay").style.display = "none";
    if(myRole == "spectator"){
        let g = await getPlayerList();
        spectatorBuildPlayerPointsTable(g);
    }
    if(myRole == "host"){
        document.getElementById("hostButtonToggle").style.display = "flex";
    }
}

async function makeTableForHiddenGags(){ 
    let result = await fetch("/gameboarddata", {
        method: "GET",
        headers: {
            "Lobby-Code": currentLobbyCode
        }
    })
    let response = await result.json();
    tableData = response;
    var categorylist = [];
    var pointlist = [];
    var tagtype;
    if (myRole == "host"){
        tagtype = "a"
    }
    else{
        tagtype = "span"
    }
    for(each of response){
        let e = JSON.parse(each)
        if(!categorylist.includes(e.Category) && e.IsHidden == true)
        {
            categorylist.push(e.Category)
        }
        if(!pointlist.includes(e.PointValue) && e.IsHidden == true)
        {
            pointlist.push(e.PointValue)
        }
    }
    let resultingHTML = `Gags:<table id = "hiddengameboard"> `
    resultingHTML += "<tr>"
    for (header of categorylist){
        resultingHTML += "<th>" + header + "</th>"
    }
    resultingHTML += "</tr>"
    for(pointrow of pointlist)
    {
        resultingHTML += "<tr>";
        for (category of categorylist){
            let pointValueForRow = "";
            //thingy = gag
            for(thingy of response){ //search for category + pointvalue matchup
                g = JSON.parse(thingy);
                if(pointValueForRow == "" && g.Category == category && g.PointValue == pointrow && g.IsHidden == true){
                    //if it has not been done before
                        pointValueForRow = "<td><" + tagtype + ` onClick="hostLoadGag(` + g.GagId + `); return false; ">` + g.PointValue + `
                                            </` + tagtype + `>
                                        </td>`;
                }
                else if(pointValueForRow != "" && g.Category == category && g.PointValue == pointrow){
                    console.log("More than one gag for the same point value in the same category! Please fix!")
                }

            }
            if(pointValueForRow == ""){
                pointValueForRow = "<td></td>";
            }
            resultingHTML += pointValueForRow;
        }
        resultingHTML += "</tr>";
    }
    let x = await getPlayerList()

    let p = buildPlayerPointsTableForHost(x)
    resultingHTML += p;
    resultingHTML +="</table>"
    resultingHTML +=`<div><button onClick="plusonehundred()">Add</button><button onClick="minusonehundred()">subtract</button></div>`
    resultingHTML += `<p id = "selectedPlayerLabel" style = "color: yellow;">Selected Player: None</p>`
    document.getElementById("floatingBox").innerHTML = resultingHTML;
    document.getElementById("floatingBoxBG").style.display = "flex";
}

async function hostLoadGag(id){
    if(myRole == "host")
    {
        sendMessage("HOST_LOAD_GAG", id);
        loadGag(id);
    }
}

async function loadGag(id){
    if (myRole == "spectator"){
        document.getElementById("footer").innerHTML = "";
    }

    let url = "/gagpage";
    let gameboard = document.getElementById("gameboard");
    let gagdisplay = document.getElementById("gagdisplay")
    const response = await fetch(url, {
    method: "GET",
    headers: {
        "Lobby-Code": currentLobbyCode,
        "GagID": id
    }
    });
    console.log("Trying to load da gag.");
    let result = await response.text();
    gameboard.style.display = "none";
    gagdisplay.style.display = "grid";
    gagdisplay.innerHTML = result;
    await loadGagJs(id);
    if (hotjoin){
            GagFlags = gameState.Flags;
            if(!hotjoiningag){
                hotjoin = false;
            }
        }

}

function resetGag(){
    gag = { //these are duplicated so that the host can run them with a network message attached
    advanceGag: async () => {},
    actuallyAdvanceGag: async () => {},
    advanceGagTo: async () => {},
    end: async () => {},
    actuallyEnd: async () => {},
    awardPoints: async () => {},
    actuallyAwardPoints: async () => {},

};
}

makeTable();

function buildPlayerPointsTableForHost(list){
    let table = "<p></p><table><tr><th>Players:</th><th>Select:</th><th>Select:</th></tr>";
    for (const n of list){
        let t = JSON.parse(n)
        if(t.Clienttype == "host" || t.Clienttype == "spectator"){
            continue;
        }
        table += "<tr><td>" + t.Name + "</td><td>" + `<button onClick="selectPlayer('` + t.Name +`')">select</button>` + "</td><td>" + t.Points + "</td></tr>"
    }
    table += "</table>"
    return table;
}

function buildPlayerPointsTable(list){
    let table = "<table><tr><th>Players:</th><th>Dollar💸:</th></tr>";
    for (const n of list){
        let t = JSON.parse(n)
        if(t.Clienttype == "host" || t.Clienttype == "spectator"){
            continue;
        }
        table += "<tr><td>" + t.Name + "</td><td>" + t.Points + "</td></tr>"
    }
    table += "</table>"
    table += "<p>Current Lobby Code: " + currentLobbyCode + "</p>"
    document.getElementById("floatingBox").innerHTML = table;
}

function spectatorBuildPlayerPointsTable(list){
    let table = "<table>";
    let toprow = "<tr>";
    let bottomrow = "<tr>";
    for (const n of list){
        let t = JSON.parse(n)
        if(t.Clienttype == "host" || t.Clienttype == "spectator"){
            continue;
        }
        toprow += "<th>" + t.Name + "</th>";
        bottomrow += "<td>" + t.Points + "</td>";
    }
    toprow += "</tr>";
    bottomrow += "</tr>";
    table += toprow + bottomrow;
    table += "</table>"
    document.getElementById("footer").innerHTML = table;
}


function selectPlayer(name){
    selectedplayer = name;
    if(document.body.contains(document.getElementById("selectedPlayerLabel"))){
        document.getElementById("selectedPlayerLabel").innerHTML = "Selected Player is: " + selectedplayer;
    }
    if(document.body.contains(document.getElementById("selectedPlayerLabelInGag"))){
        document.getElementById("selectedPlayerLabelInGag").innerHTML = "Selected Player is: " + selectedplayer;
    }
}

async function viewPoints() {
    if(floatingMenu.style.display == "none" || floatingMenu.style.display == ""){
        let g = await getPlayerList()
        buildPlayerPointsTable(g)
        floatingMenu.style.display = "flex";
    } else{
        floatingMenu.style.display = "none";
    }
}

function plusonehundred(){
    if(selectedplayer != ""){
        sendMessage("HOST_ADD_PLAYER_POINTS", {Player: selectedplayer, Points: 100});
    }
    makeTableForHiddenGags();
    selectedplayer = "";
    
}
function minusonehundred(){
    if(selectedplayer != ""){
        sendMessage("HOST_ADD_PLAYER_POINTS", {Player: selectedplayer, Points: -100});  
    }
    makeTableForHiddenGags();
    selectedplayer = "";
    
}

async function viewHostPanel() {
    if(floatingMenu.style.display == "none" || floatingMenu.style.display == ""){
        selectedplayer = ""
        makeTableForHiddenGags()
    } else{
        selectedplayer = ""
        floatingMenu.style.display = "none";
    }
}

if(hotjoiningag){
    loadGag(gameState.CurrentGag)
}
if(hotjoin){
    GagFlags = gameState.Flags;
}