const audio=document.getElementById('audio'), picker=document.getElementById('filePicker');
let songs=[], current=-1, liked=new Set(), tab='all';
const $=id=>document.getElementById(id);
const fmt=s=>{if(!isFinite(s))return'0:00';return Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')};
function choose(){picker.click()}
$('addMusic').onclick=choose;$('emptyAdd').onclick=choose;
picker.onchange=()=>{[...picker.files].forEach(file=>{if(!file.type.startsWith('audio/'))return;songs.push({file,url:URL.createObjectURL(file),title:file.name.replace(/\.[^.]+$/,''),artist:'Local audio'});});render();picker.value='';};
function render(){let visible=songs.map((s,i)=>({...s,i})).filter(s=>tab==='all'||liked.has(s.i));$('songCount').textContent=songs.length+' track'+(songs.length===1?'':'s');$('empty').style.display=visible.length?'none':'block';$('tracks').innerHTML='';visible.forEach(s=>{let el=document.createElement('div');el.className='track';el.innerHTML=`<div class="art">♫</div><div class="track-info"><strong></strong><span>Local audio</span></div><button aria-label="Like song">${liked.has(s.i)?'♥':'♡'}</button>`;el.querySelector('strong').textContent=s.title;el.querySelector('.track-info').onclick=()=>load(s.i,true);el.querySelector('button').onclick=()=>{liked.has(s.i)?liked.delete(s.i):liked.add(s.i);render();};$('tracks').append(el);});}
function load(i,autoplay){if(!songs[i])return;current=i;audio.src=songs[i].url;$('nowTitle').textContent=songs[i].title;$('nowArtist').textContent='Local audio';$('likeCurrent').textContent=liked.has(i)?'♥':'♡';if(autoplay)audio.play();$('play').textContent=audio.paused?'▶':'Ⅱ';}
$('play').onclick=()=>{if(current<0){if(songs.length)load(0,true);return;}if(audio.paused)audio.play();else audio.pause();};
$('next').onclick=()=>{if(songs.length)load((current+1)%songs.length,true)};$('prev').onclick=()=>{if(songs.length)load((current-1+songs.length)%songs.length,true)};
$('likeCurrent').onclick=()=>{if(current<0)return;liked.has(current)?liked.delete(current):liked.add(current);$('likeCurrent').textContent=liked.has(current)?'♥':'♡';render();};
audio.onplay=()=>$('play').textContent='Ⅱ';audio.onpause=()=>$('play').textContent='▶';audio.onended=()=>$('next').click();
audio.ontimeupdate=()=>{if(audio.duration){$('seek').value=audio.currentTime/audio.duration*100;$('elapsed').textContent=fmt(audio.currentTime);$('duration').textContent=fmt(audio.duration);}};
$('seek').oninput=e=>{if(audio.duration)audio.currentTime=audio.duration*e.target.value/100};$('volume').oninput=e=>audio.volume=e.target.value;audio.volume=.8;
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));render();});
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
render();