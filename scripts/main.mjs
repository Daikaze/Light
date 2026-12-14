const ID = 'averis-classic-icons';
const DEFAULT = {lights:true, sounds:true, size:32, color:'#ffffff', nativeBackground:false, opacity:1};
const records = new Map();
let failed=new WeakSet();
let timer, frame = 0, warned = false;

export function normalise(options={}) {
  const number = (v, lo, hi, fallback) => Number.isFinite(Number(v)) ? Math.max(lo,Math.min(hi,Number(v))) : fallback;
  const color = /^#[0-9a-f]{6}$/i.test(options.color??'') ? options.color : DEFAULT.color;
  return {lights:options.lights!==false,sounds:options.sounds!==false,size:number(options.size??32,16,96,32),color,nativeBackground:options.nativeBackground===true,opacity:number(options.opacity??1,.25,1,1)};
}
export function translateHandle(object) {
  const handles=object?.controls?.handles;
  if(!handles) return null;
  // Circle/ConeShapeData call the move handle "translate" in v14.
  return handles.getChildByName?.('translate') ?? handles.children?.find(h=>h.name==='translate'||h.label==='translate') ?? handles.translate ?? null;
}
export function shouldShow({gm,ready,active,enabled,visible}) {
  return Boolean(gm&&ready&&active&&enabled&&visible);
}
export function localScale(screenSize,scale) {
  return screenSize/32/Math.max(.0001,Math.abs(Number(scale)||1));
}
function settings() {
  return normalise(Object.fromEntries(Object.keys(DEFAULT).map(k=>[k,game.settings.get(ID,k)])));
}
function iconKey(object,kind) {
  return kind==='light' ? (object.document?.hidden?'lightOff':'light') : (object.document?.hidden?'soundOff':'sound');
}
// Use the very same native ControlIcon class and built-in textures as Foundry.
export function nativeIconOptions(key,config,icons,borderColor){
  if(!icons?.[key])return null;
  return {texture:icons[key],size:32,tint:parseInt(config.color.slice(1),16),...(borderColor==null?{}:{borderColor})};
}
export function nativeAppearance(icon,{background,highlight,opacity}){
  if(icon.bg)icon.bg.visible=background;
  if(icon.border)icon.border.visible=highlight;
  if(icon.tooltip)icon.tooltip.visible=false;
  icon.alpha=opacity;
}
function destroyIcon(icon){
  if(icon&&!icon.destroyed)icon.destroy({children:true,texture:false,baseTexture:false,textureSource:false});
}
function removeRecord(handle) {
  const rec=records.get(handle);if(!rec)return;
  records.delete(handle);
  if(!handle.destroyed){
    if(handle.hitArea===rec.hitArea)handle.hitArea=rec.originalHitArea;
    if(rec.hidden&&handle.alpha===0)handle.alpha=rec.originalAlpha;
  }
  if(!rec.overlay.destroyed){
    rec.overlay.parent?.removeChild(rec.overlay);
    // A native asynchronous draw can still be in progress. It owns its icon until it finishes.
    if(rec.drawing&&rec.icon?.parent===rec.overlay)rec.overlay.removeChild(rec.icon);
    rec.overlay.destroy({children:true,texture:false,baseTexture:false,textureSource:false});
  }
}
function createRecord(h,key,config,signature,object){
  const ControlIcon=globalThis.foundry?.canvas?.containers?.ControlIcon;
  const options=nativeIconOptions(key,config,globalThis.CONFIG?.controlIcons,globalThis.CONFIG?.Canvas?.dispositionColors?.CONTROLLED);
  if(!ControlIcon||!options||!h.parent)return null;
  const overlay=new PIXI.Container();
  overlay.name=ID;overlay.eventMode='none';overlay.interactiveChildren=false;overlay.visible=false;
  const icon=new ControlIcon(options);icon.eventMode='none';icon.interactiveChildren=false;
  overlay.addChild(icon);h.parent.addChild(overlay);
  const rec={overlay,icon,signature,originalHitArea:h.hitArea,hitArea:null,originalAlpha:h.alpha,hidden:false,drawing:true,ready:false};
  records.set(h,rec);
  Promise.resolve().then(()=>icon.draw()).then(()=>{
    rec.drawing=false;
    if(records.get(h)!==rec||h.destroyed||overlay.destroyed){destroyIcon(icon);return;}
    if(!icon.icon)throw Error('Native ControlIcon has no sprite');
    // Native sprite bounds can be top-left or centered; center actual glyph on handle.
    const b=icon.icon.getBounds();
    const center=overlay.toLocal(new PIXI.Point(b.x+b.width/2,b.y+b.height/2));
    icon.position.set(icon.x-center.x,icon.y-center.y);
    rec.ready=true;schedule();
  }).catch(error=>{
    rec.drawing=false;
    if(records.get(h)===rec)removeRecord(h);else destroyIcon(icon);
    failed.add(h);
    if(!warned){warned=true;console.warn(ID,'Native icon could not be drawn; original handle retained.',error);}
  });
  return rec;
}
function clear() {for(const h of [...records.keys()])removeRecord(h);}
function visibleHandle(h) {return h&&!h.destroyed&&h.visible!==false&&h.renderable!==false&&h.worldVisible!==false;}
function apply(object,kind,config,seen){
  const h=translateHandle(object);
  if(!visibleHandle(h)||!h.parent||object.destroyed||object.visible===false)return;
  seen.add(h);
  if(failed.has(h))return;
  const key=iconKey(object,kind),signature=JSON.stringify([key,config.color]);
  let rec=records.get(h);
  if(rec&&(rec.signature!==signature||rec.overlay.destroyed||rec.overlay.parent!==h.parent)){removeRecord(h);rec=null;}
  if(!rec)rec=createRecord(h,key,config,signature,object);
  if(!rec?.ready)return;
  // Sibling overlay preserves the original handle's event target and allows its dot to be transparent.
  const origin=h.toGlobal(new PIXI.Point(0,0)),unit=h.toGlobal(new PIXI.Point(1,0));
  const parent=h.parent,p=parent.toLocal(origin);
  const axis=parent.toGlobal(new PIXI.Point(p.x+1,p.y));
  const scale=Math.hypot(axis.x-origin.x,axis.y-origin.y)||1;
  rec.overlay.position.set(p.x,p.y);
  rec.overlay.scale.set(localScale(config.size,scale));
  rec.overlay.rotation=-Math.atan2(axis.y-origin.y,axis.x-origin.x);
  nativeAppearance(rec.icon,{background:config.nativeBackground,highlight:!!(h.hovered||object.hover||object.controlled),opacity:config.opacity});
  rec.overlay.visible=true;
  // Alpha does not change hit testing in the Pixi event system. Do not disable visible,
  // renderable or eventMode on the native handle, and restore alpha when leaving the layer.
  if(!rec.hidden||h.alpha!==0)rec.originalAlpha=h.alpha;
  h.alpha=0;rec.hidden=true;
  const handleScale=Math.hypot(unit.x-origin.x,unit.y-origin.y)||1;
  const size=localScale(config.size,handleScale);
  if(h.hitArea!==rec.hitArea)rec.originalHitArea=h.hitArea;
  if(rec.size!==size||h.hitArea!==rec.hitArea){
    const original=rec.originalHitArea,radius=16*size;
    rec.hitArea={contains:(x,y)=>Math.abs(x)<=radius&&Math.abs(y)<=radius||Boolean(original?.contains?.(x,y))};
    h.hitArea=rec.hitArea;rec.size=size;
  }
}
function sync(){
  if(!globalThis.game?.user?.isGM||!globalThis.canvas?.ready){clear();return;}
  try{
    const config=settings(),seen=new Set();
    for(const [kind,layer,enabled] of [['light',canvas.lighting,config.lights],['sound',canvas.sounds,config.sounds]]){
      if(!shouldShow({gm:game.user.isGM,ready:canvas.ready,active:!!layer&&canvas.activeLayer===layer,enabled,visible:layer?.visible!==false}))continue;
      for(const object of layer.placeables??[])apply(object,kind,config,seen);
      // Existing preview handles (if present) also follow the native drag operation.
      for(const object of layer.preview?.children??[])if(object?.controls)apply(object,kind,config,seen);
    }
    for(const h of [...records.keys()])if(!seen.has(h))removeRecord(h);
  }catch(error){clear();if(!warned){warned=true;console.warn(ID,'Classic marker could not be drawn; native controls retained.',error);}}
}
function schedule(){if(frame)return;frame=requestAnimationFrame(()=>{frame=0;sync();});}
function stop(){if(timer)clearInterval(timer);timer=null;if(frame)cancelAnimationFrame(frame);frame=0;clear();failed=new WeakSet();}
function start(){stop();if(!game.user.isGM)return;schedule();timer=setInterval(()=>{if(canvas.ready&&(records.size||canvas.activeLayer===canvas.lighting||canvas.activeLayer===canvas.sounds))schedule();},200);}
if(globalThis.Hooks){
  Hooks.once('init',()=>{
    const register=(key,opts)=>game.settings.register(ID,key,{scope:'client',config:true,default:DEFAULT[key],onChange:schedule,...opts});
    register('lights',{name:'Classic Light Icons',hint:'Show classic light icons on the Lighting layer (GM only).',type:Boolean});
    register('sounds',{name:'Classic Sound Icons',hint:'Show classic speaker icons on the Ambient Sounds layer (GM only).',type:Boolean});
    register('size',{name:'Icon Size',hint:'Size in screen pixels, independent of canvas zoom.',type:Number,range:{min:16,max:96,step:2}});
    register('color',{name:'Icon Color',hint:'Hex color, e.g. #ffffff or #ffd65a.',type:String});
    register('nativeBackground',{name:'Native Icon Background',hint:'Optional original Foundry ControlIcon background. Off by default; no custom black square.',type:Boolean});
    register('opacity',{name:'Icon Opacity',type:Number,range:{min:.25,max:1,step:.05}});
  });
  Hooks.on('canvasReady',start);Hooks.on('canvasTearDown',stop);
  for(const name of ['drawAmbientLight','drawAmbientSound','refreshAmbientLight','refreshAmbientSound','destroyAmbientLight','destroyAmbientSound','activateLightingLayer','deactivateLightingLayer','activateSoundsLayer','deactivateSoundsLayer','canvasPan'])Hooks.on(name,schedule);
}
