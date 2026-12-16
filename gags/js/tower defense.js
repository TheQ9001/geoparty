document.getElementById("header").style.display = "none";
document.getElementById("footer").style.display = "none";
document.getElementById("gagdisplay").style.margin = 0;
document.getElementById("gagdisplay").style.padding = 0;
document.getElementById("gagdisplay").style.width = "100%";
console.log("i am a canvas yippee!")
var ctx;
var canvas;
var bgimage = new Image()
bgimage.src = "static/images/bubbles.jpg"
//pray canvas is loaded by now
setTimeout(() => {
initcanvas()
}, 300)
function initcanvas(){
    console.log("initializing canvas");
    update();
}

function render() {
    if (ctx == null) {
        canvas = document.getElementById("MapCanvas");
        ctx = canvas.getContext("2d");
    }
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(bgimage, 0,0);
    
}

function update() {
    requestAnimationFrame(update);
    render();
}