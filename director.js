/* Story Director: plan by duration, cause and consequence, continuity, sound effects */
const TAGS=['walk','run','jump','wave','sad','police','arrest','jail','escape','crowd','party','shrink','grow'];
const PACE={fast:3,balanced:4.5,cinema:6};
let target=0;

function check(lines){
  const bad=[];let custody='free',chased=false,broke=false;
  lines.forEach((l,i)=>{
    const no=m=>bad.push(`Scena ${i+1}: ${m}`);
    if(!TAGS.includes(l.act))no(`acțiune necunoscută [${l.act}]`);
    if(custody!='free'&&['walk','run','jump','wave','shrink','grow'].includes(l.act))no('eroul e reținut, dar apare liber');
    if(l.act=='run')broke=true;
    if(l.act=='police'){chased=true}
    if(l.act=='arrest'){if(!chased)no('arest fără intervenția poliției');custody=custody=='jail'?'jail':'arrested'}
    if(l.act=='jail'){if(custody=='free')no('închisoare fără arest');custody='jail'}
    if(l.act=='escape'){if(custody=='free')no('eliberare fără reținere');custody='free';chased=false}
    if(l.act=='party')custody='free';
  });
  if(broke&&/illegal|ilegal/i.test(lines.map(l=>l.text).join(' '))&&!lines.some(l=>l.act=='police'))bad.push('Regula e încălcată, dar nu urmează nicio consecință');
  return bad;
}

async function llm(prompt){
  const h={'Content-Type':'application/json'},k=$('key').value.trim();if(k)h.Authorization='Bearer '+k;
  const r=await fetch(services[$('prov').value][0]+'/chat/completions',{method:'POST',headers:h,body:JSON.stringify({model:$('model').value,messages:[{role:'user',content:prompt}]})});
  const j=await r.json();if(!r.ok)throw Error(j.error?.message||r.status);
  const t=j.choices[0].message.content;
  return JSON.parse(t.slice(t.indexOf('{'),t.lastIndexOf('}')+1));
}
const toText=s=>s.map(x=>`[${x.act}] ${x.text}`).join('\n');

async function direct(idea,sec,pace){
  const total=Math.max(4,Math.round(sec/PACE[pace])),words=Math.round(sec*2.2/total);
  const rules=`Reply only with JSON: {"world":{"rules":[],"cast":[],"state":""},"scenes":[{"act":"","text":"","cause":""}]}.
act is one of ${TAGS.join(', ')}. text: English first-person narration, about ${words} words, describing exactly what act shows. cause: the earlier event that leads here.
Every important action gets a visible consequence. Order: police before arrest, arrest before jail. A held hero stays held until escape or party. No filler.`;
  let scenes=[],world={};
  for(let n=0;n<total;n+=20){
    const size=Math.min(20,total-n);
    say(`Regizez scenele ${n+1}-${n+size} din ${total}…`);
    const p=`You are a film director. Idea: ${idea}\nWrite scenes ${n+1}-${n+size} of ${total}. ${n+size==total?'End the story now.':'Do not end the story yet.'}\nWorld so far: ${JSON.stringify(world)}\nPrevious scenes:\n${toText(scenes.slice(-8))}\n${rules}`;
    let part,errors;
    for(let tryNo=0;tryNo<3;tryNo++){
      part=await llm(p+(errors?'\nFix these continuity errors: '+errors.join('; '):''));
      errors=check([...scenes,...part.scenes]);
      if(!errors.length)break;
    }
    scenes.push(...part.scenes);world=part.world;
  }
  return scenes;
}

function fit(durs){
  if(!target)return durs;
  const f=Math.min(1.5,Math.max(1,target/durs.reduce((a,b)=>a+b)));
  return durs.map(d=>d*f);
}

function sfx(ac,dest,lines,durs,starts,t0){
  const tone=(at,f,len,vol,type='sine')=>{const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=f;
    g.gain.setValueAtTime(vol,at);g.gain.exponentialRampToValueAtTime(.001,at+len);o.connect(g);g.connect(dest);g.connect(ac.destination);o.start(at);o.stop(at+len)};
  lines.forEach((l,i)=>{const at=t0+starts[i],d=durs[i];
    if(l.act=='walk'||l.act=='run'){const step=l.act=='run'?.24:.45;for(let t=0;t<d;t+=step)tone(at+t,90,.08,.12,'triangle')}
    if(l.act=='police'||l.act=='arrest')for(let t=0;t<Math.min(d,2.5);t+=.5)tone(at+t,(t*2)%2?650:900,.5,.04);
    if(l.act=='arrest')tone(at+d*.5,70,.3,.2,'square');
    if(l.act=='jail')for(const t of[0,.15])tone(at+d*.4+t,520,.6,.07,'square');
  });
}

if(typeof document!='undefined'){
  $('auto').parentElement.insertAdjacentHTML('beforebegin',`<div class="row"><select id="dur" aria-label="Durată">${[30,45,60,90,120,180,300,600].map(s=>`<option value="${s}"${s==60?' selected':''}>${s<120?s+' secunde':s/60+' minute'}</option>`).join('')}<option value="0">Personalizată</option></select><input id="custom" type="number" min="15" max="900" placeholder="secunde" hidden><select id="pace" aria-label="Ritm"><option value="fast">Rapid (BlockTown, ~3 s)</option><option value="balanced" selected>Echilibrat</option><option value="cinema">Cinematografic</option></select><button id="verify">Verifică logica</button></div>`);
  $('dur').onchange=()=>$('custom').hidden=$('dur').value!='0';
  const report=()=>{const e=check(parse());say(e.length?e.join(' · '):'Continuitate verificată: nicio problemă.')};
  $('verify').onclick=report;
  $('auto').onclick=async()=>{
    const idea=$('ask').value.trim(),sec=+$('dur').value||+$('custom').value;
    if(!idea||!sec)return say('Scrie ideea și alege durata.');
    $('auto').disabled=true;
    try{$('script').value=toText(await direct(idea,sec,$('pace').value));target=sec;report()}
    catch(e){say('Regizorul AI nu a răspuns corect: '+e.message)}
    finally{$('auto').disabled=false}
  };
}
if(typeof module!='undefined')module.exports={check,fit};
