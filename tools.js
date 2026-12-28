/* Connectors: narration (Piper, ElevenLabs), subtitles (Groq Whisper), animation (uploads, ComfyUI), MP4 (local worker) */
const WORKER='http://127.0.0.1:8765';
let media=[];
document.querySelector('#make').closest('div').insertAdjacentHTML('afterend',`<section><h2>Unelte externe</h2>
<p><label>Narațiune <select id="tts"><option value="kokoro">Kokoro, în browser (gratuit)</option><option value="piper">Piper, pe PC (gratuit)</option><option value="eleven">ElevenLabs (limită gratuită, apoi plată)</option></select></label></p>
<input id="ekey" type="password" placeholder="Cheie ElevenLabs"><input id="evoice" placeholder="Voice ID ElevenLabs">
<p><label>Subtitrări pentru înregistrarea ta <select id="subs"><option value="local">Whisper în browser</option><option value="groq">Groq Whisper (cheie gratuită)</option></select></label></p>
<input id="gkey" type="password" placeholder="Cheie Groq">
<p><label>Clipuri sau imagini, în ordinea scenelor (ex. din Google Flow)<input id="clips" type="file" multiple accept="video/*,image/*"></label></p>
<p><label>ComfyUI: workflow în format API, cu %PROMPT%<input id="wf" type="file" accept=".json"></label></p>
<div class="row"><button id="comfy">Generează scenele cu ComfyUI</button><button id="mp4">Convertește în MP4 1080×1920</button></div></section>`);

const ok=async r=>{if(!r.ok)throw Error(`${r.status} ${(await r.text()).slice(0,150)}`);return r};
const external=()=>$('tts').value!='kokoro';
async function narrate(lines){
  const piper=$('tts').value=='piper';
  if(!piper&&!confirm(`ElevenLabs consumă credite (${lines.reduce((n,l)=>n+l.text.length,0)} caractere). Continui?`))throw Error('Anulat');
  const out=[];
  for(const [i,l] of lines.entries()){
    say(`Voce ${i+1} din ${lines.length}…`);
    const r=await ok(await fetch(piper?WORKER+'/tts':'https://api.elevenlabs.io/v1/text-to-speech/'+encodeURIComponent($('evoice').value.trim()),
      {method:'POST',headers:{'Content-Type':'application/json',...(piper?{}:{'xi-api-key':$('ekey').value.trim()})},
       body:JSON.stringify(piper?{text:l.text}:{text:l.text,model_id:'eleven_multilingual_v2'})}));
    out.push(await audio.decodeAudioData(await r.arrayBuffer()));
  }
  return out;
}
async function groqWords(file){
  const f=new FormData();f.append('file',file);f.append('model','whisper-large-v3-turbo');
  f.append('response_format','verbose_json');f.append('timestamp_granularities[]','word');
  const r=await ok(await fetch('https://api.groq.com/openai/v1/audio/transcriptions',{method:'POST',headers:{Authorization:'Bearer '+$('gkey').value.trim()},body:f}));
  return (await r.json()).words.map(w=>({w:w.word.trim(),a:w.start,b:w.end}));
}

function load(blob){
  const url=URL.createObjectURL(blob);
  return new Promise((res,rej)=>{
    const video=blob.type.startsWith('video'),el=video?document.createElement('video'):new Image();
    el.onerror=()=>rej(Error('Fișier media invalid'));
    if(video){el.muted=el.loop=el.playsInline=true;el.onloadeddata=()=>res(el)}else el.onload=()=>res(el);
    el.src=url;
  });
}
function drawMedia(ctx,i){
  const m=media[i];if(!m)return false;
  media.forEach((x,k)=>{if(k!=i&&x?.pause)x.pause()});
  if(m.paused)m.play();
  const w=m.videoWidth||m.width,h=m.videoHeight||m.height,s=Math.max(720/w,1280/h);
  ctx.drawImage(m,(720-w*s)/2,(1280-h*s)/2,w*s,h*s);return true;
}
$('clips').onchange=async()=>{
  try{media=await Promise.all([...$('clips').files].sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true})).map(load));say(`${media.length} scene înlocuite.`)}
  catch(e){say(e.message)}
};
$('comfy').onclick=async()=>{
  const C='http://127.0.0.1:8188',file=$('wf').files[0];
  if(!file)return say('Alege fișierul workflow.');
  $('comfy').disabled=true;
  try{
    const wf=await file.text(),lines=parse();
    for(const [i,l] of lines.entries()){
      say(`ComfyUI: scena ${i+1} din ${lines.length}…`);
      const text=JSON.stringify(`3D block-style character, geometric city, cinematic light, vertical. ${l.act}: ${l.text}`).slice(1,-1);
      const {prompt_id}=await (await ok(await fetch(C+'/prompt',{method:'POST',body:JSON.stringify({prompt:JSON.parse(wf.replaceAll('%PROMPT%',()=>text))})}))).json();
      let done;
      for(let n=0;!done&&n<900;n++){await new Promise(r=>setTimeout(r,2000));done=(await (await fetch(C+'/history/'+prompt_id)).json())[prompt_id]}
      const f=Object.values(done?.outputs||{}).flatMap(o=>[...(o.videos||[]),...(o.gifs||[]),...(o.images||[])])[0];
      if(!f)throw Error('ComfyUI nu a returnat niciun fișier');
      media[i]=await load(await (await ok(await fetch(C+'/view?'+new URLSearchParams(f)))).blob());
    }
    say('Scenele sunt gata. Apasă „Creează video”.');
  }catch(e){say('ComfyUI: '+e.message)}
  finally{$('comfy').disabled=false}
};
$('mp4').onclick=async()=>{
  if($('dl').hidden)return say('Creează întâi videoclipul.');
  try{
    say('FFmpeg convertește…');
    const r=await ok(await fetch(WORKER+'/mp4',{method:'POST',body:await (await fetch($('dl').href)).blob()}));
    const a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download='short-1080x1920.mp4';a.click();say('MP4 gata.');
  }catch(e){say('Worker local: '+e.message)}
};
