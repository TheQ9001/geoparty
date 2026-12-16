var docbody = "";
var scriptElement = null;
var name;
var currentLobbyCode;
var floatingMenu;
document.addEventListener("DOMContentLoaded", async () =>{
floatingMenu = document.getElementById("floatingBoxBG");
floatingMenu.addEventListener("click", () => {
    floatingMenu.style.display = "none";
})
document.getElementById("floatingBox").addEventListener("click", (event) =>{
    event.stopPropagation();
});
    //get the main page
docbody = document.getElementById("maincontainer");
loadNewPage("/mainpage")

});

async function loadAssociatedJs(scriptToLoad){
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
    scriptElement.src = scriptToLoad;
    document.body.appendChild(scriptElement);
}

async function loadNewPage(url){

const response = await fetch(url, {
    method: "GET"
});

let scriptToLoad = response.headers.get("X-Load-Script")
let result = await response.text();
docbody.innerHTML = result;
if(scriptToLoad){
    loadAssociatedJs(scriptToLoad);
}

}

async function loadAssociatedJsInLobby(scriptToLoad){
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
    scriptElement.src = scriptToLoad + "?code=" + currentLobbyCode;
    document.body.appendChild(scriptElement);
}

async function loadNewPageInLobby(url){

const response = await fetch(url, {
    method: "GET",
    headers: {
        "Lobby-Code": currentLobbyCode
    }
    
});

let scriptToLoad = response.headers.get("X-Load-Script")
let result = await response.text();
docbody.innerHTML = result;
if(scriptToLoad){
    loadAssociatedJsInLobby(scriptToLoad);
}

}

