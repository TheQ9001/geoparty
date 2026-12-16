const joinbutton = document.getElementById("joingamebutton")
const lobbybutton = document.getElementById("createlobbybutton")
const namebox = document.getElementById("nameInput")
const lobbyCodeBox = document.getElementById("lobbycodeInput")

joinbutton.addEventListener("click", () => {
    name = namebox.value;
    const lobbycode = lobbyCodeBox.value;
    if(!name){
        alert("Please input a name.")
    }
    else if(!lobbycode){
        alert("Please enter a lobby code.")
    }
    else{
        loadNewPage("/join?code=" + lobbycode.toUpperCase() + "&name="+name)
    }
    
})

lobbybutton.addEventListener("click", () => {
    name = namebox.value;
    const lobbycode = lobbyCodeBox.value;
    if(!name){
        alert("Please input a name.")
    }
    else{
        loadNewPage("/createLobby?" + "name="+name)
    }
    
})