/* Un singur buton: idee, scenariu, imagini, voce, subtitrări, video */
document.querySelector('main section').insertAdjacentHTML('beforebegin',`<section><h2>Conectare (o singură dată)</h2>
<input id="curl" placeholder="Adresa Worker-ului (https://...workers.dev)" style="width:100%"><input id="cpass" type="password" placeholder="Parola Worker-ului">
<p><label>Imagine <select id="visual"><option value="3d">Animație 3D block (gratuită, în browser)</option><option value="ai">Imagini AI cu mișcare de cameră</option></select></label></p></section>`);
$('ekey').closest('section').hidden=true;
$('prov').add(new Option('Contul meu Cloudflare','cloud'),0);
function connect(){
  const url=$('curl').value.trim().replace(/\/+$/,'');
  localStorage.setItem('studio',JSON.stringify([url,$('cpass').value]));
  services.cloud=[url+'/v1','cloud','https://dash.cloudflare.com'];
  $('prov').value='cloud';$('model').value='cloud';$('key').value=$('cpass').value;
}
[$('curl').value,$('cpass').value]=JSON.parse(localStorage.getItem('studio')||'["",""]');
connect();$('curl').onchange=$('cpass').onchange=connect;

async function pictures(){
  const lines=parse(),out=[];
  const cast=(await llm(`Reply only with JSON {"look":""}: one fixed visual description (face, hair, clothes, colors) of every recurring character in this story:\n${$('script').value}`)).look;
  for(const [i,l] of lines.entries()){
    say(`Imaginea ${i+1} din ${lines.length}…`);
    const r=await fetch(services.cloud[0].replace('/v1','/image'),{method:'POST',headers:{Authorization:'Bearer '+$('cpass').value,'Content-Type':'application/json'},
      body:JSON.stringify({prompt:`3D toy block characters with cubic heads, geometric colorful city, cinematic light, no text. Characters: ${JSON.stringify(cast)}. Scene: ${l.act}, ${l.text}`})});
    const j=await r.json();if(!r.ok)throw Error(j.error.message);
    out.push(await load(await (await fetch('data:image/jpeg;base64,'+j.image)).blob()));
  }
  return out;
}
const plain=drawMedia;
drawMedia=(ctx,i)=>{
  const m=media[i];if(!(m instanceof Image))return plain(ctx,i);
  if(m.shown!=i){m.shown=i;m.t0=performance.now()}
  const s=1280/m.height*(1+Math.min(.15,(performance.now()-m.t0)/60000));
  ctx.drawImage(m,(720-m.width*s)/2,(1280-m.height*s)/2,m.width*s,m.height*s);return true;
};
const plan=$('auto').onclick;
$('auto').onclick=async()=>{
  if(!$('curl').value||!$('cpass').value)return say('Completează întâi conectarea.');
  connect();audio=audio||new AudioContext();audio.resume();$('file').value='';
  target=0;media=[];
  await plan();
  if(!target)return;
  $('auto').disabled=true;
  try{if($('visual').value=='ai')media=await pictures();$('make').click()}
  catch(e){say('Imagini: '+e.message)}
  finally{$('auto').disabled=false}
};
