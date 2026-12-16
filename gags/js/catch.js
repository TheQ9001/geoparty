var selectedplayer = "";
var gagstate = 0;
var currentGag = "{{.gagid}}";
var pointsToAward = "{{.pointvalue}}"
var sadmusic = new Audio("/static/audio/031 Darkness Falls.flac");
sadmusic.loop = true;
var madofallen = new Image();
madofallen.src = "static/images/madofall.png"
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
    if(gagstate == 1){
    await animateValuevh(-30,80,2000,document.getElementById("mado"));
    document.getElementById("mado").src = madofallen.src;
    if(myRole == "spectator" || myRole == "host"){
        sadmusic.play()
    }
    animateValue(hexToRgb("#0000FF"), hexToRgb("#000000"), 8000, document.getElementById("maincontainer"),"background-color",lerpColor)
    await animateValue(hexToRgb("#0000FF"), hexToRgb("#000000"), 8000, document.getElementById("gagdisplay"),"background-color",lerpColor)
    await animateValue(0, 1, 5000, document.getElementById("textone"), "opacity", lerp)
    await animateValue(0, 1, 5000, document.getElementById("texttwo"), "opacity", lerp)
    }
}

gag.end = async function() {
    sendMessage("HOST_END_GAG", currentGag);
    gag.actuallyEnd();
}
gag.actuallyEnd = async function() {
    gagstate = 0;
    GagFlags[currentGag] = true;
    sadmusic.pause();
    sadmusic.currentTime = 0;
    document.getElementById("gagdisplay").style.backgroundColor = "#0000FF"
    document.getElementById("maincontainer").style.backgroundColor = "#0000FF"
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

function lerp(start, end, t) {
    return start + (end - start) * t;
}
function easein(start, end, t) {
    return start + (end - start) * t * t;
}
function lerpColor(start, end, t){
    color()
    
    return 
}

function hexToRgb(hex) {
    const bigint = parseInt(hex.replace("#", ""), 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return [r, g, b];
}

function lerpColor(startRGB, endRGB, t) {
    // Lerp each color channel individually
    const r = Math.round(lerp(startRGB[0], endRGB[0], t));
    const g = Math.round(lerp(startRGB[1], endRGB[1], t));
    const b = Math.round(lerp(startRGB[2], endRGB[2], t));
    
    // Return a CSS-compatible RGB string
    return `rgb(${r}, ${g}, ${b})`;
}

function animateValue(start, end, duration, object, property, lerptype) {
    return new Promise((resolve) => {
        const startTime = performance.now();

        function update(currentTime) {
            // Calculate progress between 0 and 1
            const elapsed = currentTime - startTime;
            let t = elapsed / duration;

            if (t > 1) t = 1; 

            const currentValue = lerptype(start, end, t);
            object.style[property] = currentValue;

            if (t < 1) {
                requestAnimationFrame(update);
            } else{
                resolve();
            }
        }

        requestAnimationFrame(update);
    })
    
}


function animateValuevh(start, end, duration, object) {
    return new Promise((resolve) => {
        const startTime = performance.now();

        function update(currentTime) {
            // Calculate progress between 0 and 1
            const elapsed = currentTime - startTime;
            let t = elapsed / duration;

            if (t > 1) t = 1; 

            const currentValue = easein(start, end, t);
            object.style.top = currentValue + "vh";

            if (t < 1) {
                requestAnimationFrame(update);
            } else{
                resolve();
            }
        }

        requestAnimationFrame(update);
    })
    
}