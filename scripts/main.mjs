const ID = 'averis-classic-icons';
const DEFAULT = {lights:true, sounds:true, size:32, color:'#ffffff', background:true, opacity:1};
const records = new Map();
const textures = new Map();
let timer, frame = 0, warned = false, generation = 0;

export function normalise(options={}) {
  const number = (v, lo, hi, fallback) => Number.isFinite(Number(v)) ? Math.max(lo,Math.min(hi,Number(v))) : fallback;
  const color = /^#[0-9a-f]{6}$/i.test(options.color??'') ? options.color : DEFAULT.color;
  return {lights:options.lights!==false,sounds:options.sounds!==false,size:number(options.size??32,16,96,32),color,background:options.background!==false,opacity:number(options.opacity??1,.25,1,1)};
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
function requestTexture(key) {
  if(textures.has(key)) return textures.get(key);
  textures.set(key,null);
  const src=globalThis.CONFIG?.controlIcons?.[key];
  const loader=globalThis.foundry?.canvas?.loadTexture;
  if(src&&loader){
    const epoch=generation;
    Promise.resolve().then(()=>loader(src)).then(texture=>{
      if(epoch!==generation)return;
      if(texture?.baseTexture||texture?.source){textures.set(key,texture);schedule();}
    }).catch(()=>{});
  }
  return null;
}
function rounded(g,x,y,w,h,r,fill,border) {
  if(typeof g.beginFill==='function') {
    if(border!==undefined)g.lineStyle(1.3,border,1);
    g.beginFill(fill,1).drawRoundedRect(x,y,w,h,r).endFill();g.lineStyle(0);
  } else {
    g.roundRect(x,y,w,h,r).fill(fill);if(border!==undefined)g.stroke({width:1.3,color:border});
  }
}
function line(g,points,color,width=2) {
  if(typeof g.lineStyle==='function')g.lineStyle(width,color,1);
  g.moveTo(points[0][0],points[0][1]);for(const p of points.slice(1))g.lineTo(...p);
  if(typeof g.lineStyle!=='function')g.stroke({width,color});
}
function circle(g,x,y,r,color) {
  if(typeof g.lineStyle==='function')g.lineStyle(2,color,1).drawCircle(x,y,r).lineStyle(0);
  else g.circle(x,y,r).stroke({width:2,color});
}
function fallbackGlyph(kind,off,color) {
  const g=new PIXI.Graphics();
  if(kind==='light'){
    circle(g,0,-4,6,color);line(g,[[-3,1],[-3,6],[3,6],[3,1]],color);
    line(g,[[-3,9],[3,9]],color);line(g,[[0,-15],[0,-12]],color);line(g,[[-11,-8],[-8,-7]],color);line(g,[[11,-8],[8,-7]],color);
  }else{
    line(g,[[-11,-4],[-6,-4],[1,-10],[1,10],[-6,4],[-11,4],[-11,-4]],color);
    if(!off){line(g,[[5,-5],[8,0],[5,5]],color);line(g,[[9,-9],[13,0],[9,9]],color);}
  }
  if(off)line(g,[[-11,11],[11,-11]],0xf26a6a,2.4);
  return g;
}
function createOverlay(key,kind,config,texture) {
  const group=new PIXI.Container();
  group.name=ID;group.eventMode='none';group.interactiveChildren=false;
  const color=parseInt(config.color.slice(1),16),off=key.endsWith('Off');
  if(config.background){const bg=new PIXI.Graphics();rounded(bg,-16,-16,32,32,4,0x151515,off?0xc76565:0xc2bdb3);group.addChild(bg);}
  if(texture){
    const sprite=new PIXI.Sprite(texture);sprite.anchor.set(.5);const ratio=24/Math.max(texture.width||24,texture.height||24);sprite.scale.set(ratio);sprite.tint=color;group.addChild(sprite);
  }else group.addChild(fallbackGlyph(kind,off,color));
  group.alpha=config.opacity;
  return group;
}
function removeRecord(handle) {
  const rec=records.get(handle);if(!rec)return;
  if(!handle.destroyed&&handle.hitArea===rec.hitArea)handle.hitArea=rec.originalHitArea;
  if(!rec.overlay.destroyed){rec.overlay.parent?.removeChild(rec.overlay);rec.overlay.destroy({children:true,texture:false,baseTexture:false,textureSource:false});}
  records.delete(handle);
}
function clear() {for(const h of [...records.keys()])removeRecord(h);}
function visibleHandle(h) {return h&&!h.destroyed&&h.visible!==false&&h.renderable!==false&&h.worldVisible!==false;}
function apply(object,kind,config,seen){
  const h=translateHandle(object);
  if(!visibleHandle(h)||object.destroyed||object.visible===false)return;
  seen.add(h);
  const key=iconKey(object,kind),texture=requestTexture(key);
  const signature=JSON.stringify([key,config.color,config.background,config.opacity,Boolean(texture)]);
  let rec=records.get(h);
  if(rec&&(rec.signature!==signature||rec.overlay.destroyed||rec.overlay.parent!==h)){removeRecord(h);rec=null;}
  if(!rec){
    const overlay=createOverlay(key,kind,config,texture);
    h.addChild(overlay);rec={overlay,signature,originalHitArea:h.hitArea,hitArea:null};records.set(h,rec);
  }
  // A fixed screen-space size remains readable at distant zoom levels.
  const origin=h.toGlobal(new PIXI.Point(0,0));const unit=h.toGlobal(new PIXI.Point(1,0));
  const scale=Math.hypot(unit.x-origin.x,unit.y-origin.y)||1;
  const size=localScale(config.size,scale);
  rec.overlay.scale.set(size);rec.overlay.rotation=-Math.atan2(unit.y-origin.y,unit.x-origin.x);
  // Keep the native handle's events. Extend its hit area rather than installing a new click handler.
  // Restore exactly the previous hit area when disabled or when leaving the layer.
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
function stop(){if(timer)clearInterval(timer);timer=null;if(frame)cancelAnimationFrame(frame);frame=0;clear();generation++;textures.clear();}
function start(){stop();if(!game.user.isGM)return;schedule();timer=setInterval(()=>{if(canvas.ready&&(records.size||canvas.activeLayer===canvas.lighting||canvas.activeLayer===canvas.sounds))schedule();},200);}
if(globalThis.Hooks){
  Hooks.once('init',()=>{
    const register=(key,opts)=>game.settings.register(ID,key,{scope:'client',config:true,default:DEFAULT[key],onChange:schedule,...opts});
    register('lights',{name:'Classic Light Icons',hint:'Show classic light icons on the Lighting layer (GM only).',type:Boolean});
    register('sounds',{name:'Classic Sound Icons',hint:'Show classic speaker icons on the Ambient Sounds layer (GM only).',type:Boolean});
    register('size',{name:'Icon Size',hint:'Size in screen pixels, independent of canvas zoom.',type:Number,range:{min:16,max:96,step:2}});
    register('color',{name:'Icon Color',hint:'Hex color, e.g. #ffffff or #ffd65a.',type:String});
    register('background',{name:'Icon Background',hint:'Show a dark square behind the icon. Without it, the native center dot can remain visible.',type:Boolean});
    register('opacity',{name:'Icon Opacity',type:Number,range:{min:.25,max:1,step:.05}});
  });
  Hooks.on('canvasReady',start);Hooks.on('canvasTearDown',stop);
  for(const name of ['drawAmbientLight','drawAmbientSound','refreshAmbientLight','refreshAmbientSound','destroyAmbientLight','destroyAmbientSound','activateLightingLayer','deactivateLightingLayer','activateSoundsLayer','deactivateSoundsLayer','canvasPan'])Hooks.on(name,schedule);
}
