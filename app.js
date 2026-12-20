import {pinchRatio, pinchState, mapPoint, smoothPoint} from './gesture.mjs';

const $ = id => document.getElementById(id);
const canvas = $('drawing'), ctx = canvas.getContext('2d');
const video = $('video'), overlay = $('landmarks'), overlayCtx=overlay.getContext('2d');
const WIDTH=canvas.width, HEIGHT=canvas.height;
const colors=['#182338','#ffffff','#e11d48','#f59e0b','#22c55e','#0891b2','#2563eb','#9333ea'];
let tool='pen', ink=colors[0], size=8, paper='#ffffff';
let marks=[], future=[], active=null, pointerId=null;
let detector=null, stream=null, cameraState='off', frame=0, lastVideoTime=-1, cameraGeneration=0;
let pinched=false, smooth=null, lastRaw=null, lastInference=-Infinity;
const cursor=$('cursor');
const setStatus = (message,on=false) => {
  $('gestureStatus').textContent=message;
  $('gestureDot').classList.toggle('on',on);
};

function setColor(value) {
  finishStroke(); ink=value; $('customColor').value=value; $('colorCode').textContent=value.toUpperCase();
  document.querySelectorAll('.swatch').forEach(s=>{
    const selected=s.dataset.color===value;
    s.classList.toggle('active',selected); s.setAttribute('aria-pressed',String(selected));
  });
}
colors.forEach(color=>{
  const button=document.createElement('button');
  button.className='swatch'; button.dataset.color=color;
  button.style.setProperty('--swatch',color);
  button.setAttribute('aria-label','Ink '+color);
  button.addEventListener('click',()=>setColor(color)); $('palette').append(button);
});
$('customColor').addEventListener('input',e=>setColor(e.target.value));
function setTool(value) {
  finishStroke(); tool=value;
  for(const id of ['pen','eraser']) {$(id).classList.toggle('active',id===value);$(id).setAttribute('aria-pressed',String(id===value));}
}
$('pen').onclick=()=>setTool('pen'); $('eraser').onclick=()=>setTool('eraser');
$('brush').addEventListener('input',e=>{
  finishStroke(); size=Number(e.target.value);
  $('brushValue').textContent=size+' px';
  $('brushDot').style.width=$('brushDot').style.height=size+'px';
});
$('paper').addEventListener('change',e=>{
  paper=e.target.value; $('surface').style.background=paper;
  $('empty').style.color=paper==='#111827'?'#a5b4cc':'#768092';
});

function drawSegment(mark,a,b) {
  ctx.globalCompositeOperation=mark.tool==='eraser'?'destination-out':'source-over';
  ctx.strokeStyle=ctx.fillStyle=mark.color; ctx.lineWidth=mark.size;
  ctx.lineJoin=ctx.lineCap='round';
  if (!a || (a.x===b.x && a.y===b.y)) {
    ctx.beginPath(); ctx.arc(b.x,b.y,mark.size/2,0,2*Math.PI);ctx.fill();
  } else {
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  }
  ctx.globalCompositeOperation='source-over';
}
function render() {
  ctx.clearRect(0,0,WIDTH,HEIGHT);
  for(const mark of marks) {
    if(mark.tool==='clear') {ctx.clearRect(0,0,WIDTH,HEIGHT);continue;}
    mark.points.forEach((p,i)=>drawSegment(mark,i?mark.points[i-1]:null,p));
  }
  updateUI();
}
function visibleMarks() {
  const lastClear=marks.findLastIndex(m=>m.tool==='clear');
  return marks.slice(lastClear+1).filter(m=>m.tool==='pen').length;
}
function updateUI() {
  $('undo').disabled=marks.length===0;
  $('redo').disabled=future.length===0;
  $('clear').disabled=visibleMarks()===0;
  $('empty').hidden=visibleMarks()>0;
  const n=visibleMarks();
  $('strokeCount').textContent=n+' '+(n===1?'mark':'marks');
}
function startStroke(point,source) {
  finishStroke();
  active={tool,color:ink,size,points:[point],source};
  // An empty eraser action should not create history.
  if(tool==='eraser' && !visibleMarks()){active=null;return;}
  future=[];marks.push(active);drawSegment(active,null,point);updateUI();
}
function addPoint(point,source) {
  if (!active || active.source!==source) {startStroke(point,source);return;}
  const last=active.points[active.points.length-1];
  if(Math.hypot(point.x-last.x,point.y-last.y)<0.7)return;
  active.points.push(point);drawSegment(active,last,point);
}
function finishStroke(source) {if(!source || active?.source===source)active=null;}
function undo(){finishStroke();if(marks.length){future.push(marks.pop());render();}}
function redo(){finishStroke();if(future.length){marks.push(future.pop());render();}}
$('undo').onclick=undo;$('redo').onclick=redo;
$('clear').onclick=()=>{finishStroke();if(visibleMarks()){future=[];marks.push({tool:'clear'});render();}};
document.addEventListener('keydown',e=>{
  if(e.target.matches('input,textarea,select'))return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.shiftKey?redo():undo();}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo();}
});
function pointerPoint(e) {
  const r=canvas.getBoundingClientRect();
  return {x:Math.max(0,Math.min(WIDTH,(e.clientX-r.left)*WIDTH/r.width)),y:Math.max(0,Math.min(HEIGHT,(e.clientY-r.top)*HEIGHT/r.height))};
}
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0 || pointerId!==null)return;
  e.preventDefault();pointerId=e.pointerId;canvas.setPointerCapture(pointerId);
  cursor.hidden=true;startStroke(pointerPoint(e),'pointer');setStatus(tool==='pen'?'Drawing':'Erasing',true);
});
canvas.addEventListener('pointermove',e=>{
  if(e.pointerId!==pointerId)return;
  const events=e.getCoalescedEvents?.();
  (events?.length?events:[e]).forEach(event=>addPoint(pointerPoint(event),'pointer'));
});
function endPointer(e) {
  if(e.pointerId!==pointerId)return;
  finishStroke('pointer');pointerId=null;setStatus('Ready to draw');
}
canvas.addEventListener('pointerup',endPointer);
canvas.addEventListener('pointercancel',endPointer);
canvas.addEventListener('lostpointercapture',endPointer);

$('export').onclick=()=>{
  const out=document.createElement('canvas');out.width=WIDTH;out.height=HEIGHT;
  const outCtx=out.getContext('2d');outCtx.fillStyle=paper;outCtx.fillRect(0,0,WIDTH,HEIGHT);outCtx.drawImage(canvas,0,0);
  out.toBlob(blob=>{
    if(!blob){setStatus('Export failed. Try again.');return;}
    const url=URL.createObjectURL(blob);const a=document.createElement('a');
    a.href=url;a.download='AirCanvas-'+new Date().toISOString().slice(0,10)+'.png';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    setStatus('Artwork exported');
  },'image/png');
};

const VERSION='0.10.14';
const BASE='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@'+VERSION;
const MODEL='https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const CONNECTIONS=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[17,0]];
async function loadDetector() {
  const {HandLandmarker,FilesetResolver}=await import(BASE+'/vision_bundle.mjs');
  const files=await FilesetResolver.forVisionTasks(BASE+'/wasm');
  const options={runningMode:'VIDEO',numHands:1,minHandDetectionConfidence:0.5,minHandPresenceConfidence:0.5,minTrackingConfidence:0.5};
  try {
    return await HandLandmarker.createFromOptions(files,{...options,baseOptions:{modelAssetPath:MODEL,delegate:'GPU'}});
  } catch(error) {
    console.warn('GPU delegate unavailable; trying CPU.',error);
    return HandLandmarker.createFromOptions(files,{...options,baseOptions:{modelAssetPath:MODEL,delegate:'CPU'}});
  }
}
function updateCameraUI(state,message,error=false) {
  cameraState=state;
  const running=state==='on', loading=state==='loading';
  $('camera').textContent=loading?'Cancel camera startup':running?'Stop camera':'Start camera';
  $('camera').disabled=false;
  $('liveLabel').textContent=running?'LIVE':loading?'LOADING':'OFF';
  $('liveLabel').classList.toggle('on',running);
  $('connectionDot').classList.toggle('on',running);
  $('connectionText').textContent=loading?'Starting':running?'Camera active':'Mouse mode';
  $('cameraMessage').textContent=message;$('cameraMessage').classList.toggle('error',error);
  $('placeholder').hidden=running;
  $('instruction').textContent=running?'Point to move the cursor. Pinch to draw or erase.':'Click and drag to draw, or start your camera to draw in the air.';
}
function resetHand() {
  pinched=false;smooth=null;lastRaw=null;cursor.hidden=true;finishStroke('hand');
}
function stopCamera(message='Camera stopped. Continue drawing with your mouse.',error=false) {
  cameraGeneration++;
  cancelAnimationFrame(frame);frame=0;
  if(stream)stream.getTracks().forEach(track=>track.stop());
  stream=null;video.srcObject=null;
  if(detector){try{detector.close();}catch(e){console.warn(e);}detector=null;}
  overlayCtx.clearRect(0,0,overlay.width,overlay.height);
  resetHand();lastVideoTime=-1;lastInference=-Infinity;
  updateCameraUI('off',message,error);setStatus('Ready to draw');
}
function friendlyError(error) {
  if(error.name==='NotAllowedError'||error.name==='PermissionDeniedError')return 'Camera permission denied. Allow camera access in your browser settings, then try again.';
  if(error.name==='NotFoundError')return 'No camera found. Connect a webcam or use mouse mode.';
  if(error.name==='NotReadableError')return 'Camera is in use or unavailable. Close other camera apps and try again.';
  return 'Could not start hand tracking. Check internet access, camera permissions and browser compatibility, then retry. Mouse mode still works.';
}
async function startCamera(){
  if(cameraState!=='off')return;
  if(!navigator.mediaDevices?.getUserMedia){stopCamera('Camera access requires HTTPS or localhost. Run the local server described in README.',true);return;}
  const generation=++cameraGeneration;
  updateCameraUI('loading','Allow webcam access in your browser.');
  try {
    // Request permission from the button action before initializing the model.
    const acquired=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},facingMode:'user'},audio:false});
    if(generation!==cameraGeneration){acquired.getTracks().forEach(track=>track.stop());return;}
    stream=acquired;video.srcObject=stream;await video.play();
    if(generation!==cameraGeneration)return;
    updateCameraUI('loading','Camera ready. Downloading the hand-tracking model…');
    const loaded=await loadDetector();
    if(generation!==cameraGeneration){loaded.close();return;}
    detector=loaded;
    if(video.videoWidth&&video.videoHeight){overlay.width=video.videoWidth;overlay.height=video.videoHeight;}
    stream.getVideoTracks().forEach(track=>track.addEventListener('ended',()=>stopCamera('Camera disconnected. Use mouse mode or reconnect it.',true),{once:true}));
    updateCameraUI('on','Move your hand into view. Good lighting improves tracking.');
    frame=requestAnimationFrame(trackHand);
  }catch(error){if(generation===cameraGeneration){console.warn(error);stopCamera(friendlyError(error),true);}}
}
$('camera').onclick=()=>cameraState==='off'?startCamera():stopCamera();

function paintLandmarks(hand) {
  const w=overlay.width,h=overlay.height;
  overlayCtx.clearRect(0,0,w,h);
  if(!hand)return;
  const p=i=>[(1-hand[i].x)*w,hand[i].y*h];
  overlayCtx.strokeStyle='#c8f46c';overlayCtx.lineWidth=2;overlayCtx.lineCap='round';
  for(const [a,b] of CONNECTIONS){overlayCtx.beginPath();overlayCtx.moveTo(...p(a));overlayCtx.lineTo(...p(b));overlayCtx.stroke();}
  for(let i=0;i<hand.length;i++){overlayCtx.fillStyle=i===8||i===4?'#ffffff':'#9de347';overlayCtx.beginPath();overlayCtx.arc(...p(i),i===8||i===4?5:3,0,Math.PI*2);overlayCtx.fill();}
}
function trackHand(now){
  if(cameraState!=='on')return;
  try{
    if(video.readyState>=2&&video.currentTime!==lastVideoTime&&now-lastInference>=32){
      lastVideoTime=video.currentTime;lastInference=now;
      const result=detector.detectForVideo(video,now);
      const hand=result.landmarks?.[0];
      paintLandmarks(hand);
      if(!hand){resetHand();if(pointerId===null)setStatus('Show your hand to the camera');}
      else if(pointerId!==null){resetHand();}
      else {
        const raw=mapPoint(hand[8]);
        if(lastRaw&&Math.hypot(raw.x-lastRaw.x,raw.y-lastRaw.y)>0.28){finishStroke('hand');smooth=null;}
        lastRaw=raw; smooth=smoothPoint(smooth,raw);
        pinched=pinchState(pinchRatio(hand,video.videoWidth||640,video.videoHeight||480),pinched);
        cursor.hidden=false;cursor.style.left=(smooth.x*100)+'%';cursor.style.top=(smooth.y*100)+'%';
        cursor.classList.toggle('down',pinched);
        cursor.style.width=cursor.style.height=Math.max(15,size*canvas.clientWidth/WIDTH)+'px';
        if(pinched){addPoint({x:smooth.x*WIDTH,y:smooth.y*HEIGHT},'hand');setStatus(tool==='pen'?'Pinch detected · Drawing':'Pinch detected · Erasing',true);}
        else {finishStroke('hand');setStatus('Hand detected · Move',true);}
      }
    }
    frame=requestAnimationFrame(trackHand);
  }catch(error){console.warn(error);stopCamera('Tracking interrupted. Restart the camera or keep using mouse mode.',true);}
}
window.addEventListener('pagehide',()=>stopCamera());
setColor(ink);updateUI();
