var selectedplayer = "";
var gagstate = 0;
var currentGag = "{{.gagid}}";
var pointsToAward = "{{.pointvalue}}"
var doublegeopartysound = new Audio("/static/audio/doublegeoparty.mp3");
doublegeopartysound.preload = "auto";
doublegeopartysound.addEventListener('canplaythrough', () => {
    doublegeopartysound.play();
}, {once: true});

gag.advanceGag = async function() {
    sendMessage("HOST_ADVANCE_GAG", "");
    gag.actuallyAdvanceGag();
}

gag.actuallyAdvanceGag = async function() {
    gagstate += 1;
    console.log("Advancing gag to state: " + gagstate);
    let objectsToAdvanceState = document.querySelectorAll(".gag-state-" + gagstate);
    objectsToAdvanceState.forEach(item => {
        item.style.display = "inline";
    });
    let objectsToDeleteState = document.querySelectorAll(".delete-at-gag-state-" + gagstate);
    objectsToDeleteState.forEach(item => {
        item.style.display = "none";
    });
    
}

gag.end = async function() {
    sendMessage("HOST_END_GAG", currentGag);
    gag.actuallyEnd();
}
gag.actuallyEnd = async function() {
    gagstate = 0;
    GagFlags[currentGag] = true;
    resetGag();
    document.getElementById("gagdisplay").innerHTML = "";
    makeTable();
}

gag.awardPoints = async function(pname) {
    sendMessage("HOST_ADD_PLAYER_POINTS", {Player: pname, Points: pointsToAward});
    if(document.body.contains(document.getElementById("selectedPlayerLabelInGag"))){
        document.getElementById("selectedPlayerLabelInGag").innerHTML = "Points awarded to: " + selectedplayer;
    }
}

gag.advanceGagTo = async function(desiredstate) {
    while (gagstate < desiredstate){
        gag.actuallyAdvanceGag()
    }
}

if(hotjoin){
    gag.advanceGagTo(gameState.State);
    hotjoiningag = false;
}