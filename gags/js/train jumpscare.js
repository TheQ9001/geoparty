var selectedplayer = "";
var gagstate = 0;
var currentGag = "{{.gagid}}";
var pointsToAward = "{{.pointvalue}}"
var trainhorn = new Audio("/static/audio/trainhorn.mp3");

gag.advanceGag = async function() {
    sendMessage("HOST_ADVANCE_GAG", "");
    gag.actuallyAdvanceGag();
}

gag.actuallyAdvanceGag = async function() {
    gagstate += 1;
    if(gagstate == 1){
    trainhorn.play();
    let train = document.getElementById("train");
    train.style.display = "block";
    train.style.position = "fixed";
    train.style.left = "50%";
    train.style.top = "0%";
    train.style.maxHeight = "";
    train.style.maxWidth = "";
    train.style.objectFit = "cover";
    train.style.transform = "translateX(-50%)"; 
    train.style.zIndex = "9999"
    animateValue(100,8000,2000,train, "height", easein, "px");
    await animateValue(100,8000,2000,train, "width", easein, "px");
    train.style.display = "none";
    }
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
    trainhorn.pause();
    trainhorn.currentTime = 0;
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

function animateValue(start, end, duration, object, property, lerptype, unit = "") {
    return new Promise((resolve) => {
        const startTime = performance.now();

        function update(currentTime) {
            // Calculate progress between 0 and 1
            const elapsed = currentTime - startTime;
            let t = elapsed / duration;

            if (t > 1) t = 1; 

            const currentValue = lerptype(start, end, t);
            object.style[property] = currentValue + unit;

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