var buzzarray = [];
function sendBuzz(){
    let b = document.getElementById("buzzerButton")
    b.disabled = true;
    b.innerHTML = "Buzzed!"
    let buzz = {Time: Date.now(), Name: name}
    sendMessage("PLAYER_BUZZ", buzz)
    rankBuzzes(buzz)
    ding.play().catch(err => console.error("Why did the ding fail?"))
}

function rankBuzzes(bz){
    let buzzname = bz.Name;
    let buzztime = bz.Time;
    let found = false;
    for(times of buzzarray){
        if (times.Name == buzzname){
            found = true;
        }
    }
    if (found == false){
        buzzarray.push(bz);
    }
    buzzarray.sort((a, b) => a.Time - b.Time)
    let table = "<table>"
    let first = true;
    for(each of buzzarray){
        table += "<tr>"
        if (first){
            table += `<td style = "color:black;">` + each.Name + "</td>"+ "<td> 🏁 </td></tr>"; 
            first = false;
        }
        else{
            const msdiff = each.Time - buzzarray[0].Time
            const seconds = Math.floor(msdiff / 1000);
            const milliseconds = msdiff % 1000;
            const ftime = `+${seconds}.${String(milliseconds).padStart(3, '0')}s`
            table += `<td style="color: red";>` +each.Name + "</td><td> " + ftime + "</td></tr>"
        }
    }
    table += "</table>"
    if(document.body.contains(document.getElementById("buzzerButton"))){
        document.getElementById("buzzerButton").innerHTML = table;
    }
}