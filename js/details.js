document.addEventListener("DOMContentLoaded", async function () {
  const key="Xg9GyCn2b6NViQp4vdVsvk9ct8l34qmGcoBECc7b2MuQiv7T3B56wLHL";
  const params=new URLSearchParams(location.search),id=params.get("id");
  let type=params.get("type"),resource=null;
  const api=new window.PexelsAPI(key),status=document.getElementById("detailsStatus");
  const stage=document.getElementById("resourceStage"),host=document.getElementById("resourceMedia");
  const metadata=document.getElementById("resourceMetadata"),related=document.getElementById("relatedSection");
  const relatedStatus=document.getElementById("relatedStatus");
  if(!id){fail("No se especificó el ID del recurso.");return;}
  try{
    if(type==="video")resource=await api.fetchVideoById(id);
    else if(type==="image")resource=await api.fetchImageById(id);
    else{try{resource=await api.fetchImageById(id);type="image";}catch(e){resource=await api.fetchVideoById(id);type="video";}}
    if(!resource||!resource.id)throw new Error("Recurso no encontrado");
    status.hidden=true;stage.hidden=false;
    if(typeof window.ResourceActionSheet!=='function')throw new Error('No se cargó js/action-sheet.js antes de js/details.js');
    const actions=new window.ResourceActionSheet();
    const back=document.createElement("button");back.className="details-floating details-back";back.type="button";back.setAttribute("aria-label","Regresar al feed");back.innerHTML='<span class="material-symbols-outlined">arrow_back_ios_new</span>';
    back.addEventListener("click",function(){location.href="index.html";});
    const more=document.createElement("button");more.className="details-floating details-actions";more.type="button";more.setAttribute("aria-label","Acciones del recurso");more.innerHTML='<span class="material-symbols-outlined">more_vert</span>';
    more.addEventListener("click",function(){actions.open(resource,type,type==="image"?(resource.src?.medium||resource.src?.large):(resource.image||resource.video_pictures?.[0]?.picture));});
    host.append(back,more);
    if(type==="image")renderImage(resource);else renderVideo(resource);
    renderMetadata(resource,type);
    loadRelated(resource,type);
  }catch(error){console.error(error);fail("No se pudo cargar este recurso. Comprueba el enlace o inténtalo de nuevo.");}

  function fail(message){status.textContent=message;status.classList.add("error");status.hidden=false;}
  function renderImage(data){
    const img=document.createElement("img");img.src=data.src?.original||data.src?.large2x||data.src?.large||"";img.alt=data.alt||"Imagen de Pexels";img.loading="eager";
    img.onerror=function(){if(data.src?.large&&img.src!==data.src.large)img.src=data.src.large;};host.appendChild(img);
  }
  function videoFile(data){
    const files=(data.video_files||[]).filter(f=>f?.link&&(!f.file_type||f.file_type.indexOf("mp4")>=0));
    return files.sort((a,b)=>(Number(b.width)||0)*(Number(b.height)||0)-(Number(a.width)||0)*(Number(a.height)||0))[0]||null;
  }
  function renderVideo(data){
    const file=videoFile(data);if(!file)throw new Error("Este video no contiene un archivo MP4 reproducible.");
    const player=document.createElement("div");player.className="video-player";player.style.aspectRatio=(file.width&&file.height)?file.width+"/"+file.height:"16/9";
    const video=document.createElement("video");video.src=file.link;video.poster=data.image||data.video_pictures?.[0]?.picture||"";video.preload="metadata";video.playsInline=true;
    const vignette=document.createElement("div");vignette.className="player-vignette";
    const center=document.createElement("button");center.className="player-center";center.type="button";center.innerHTML='<span class="material-symbols-outlined">play_arrow</span>';
    const controls=document.createElement("div");controls.className="player-controls";
    const current=document.createElement("span");current.className="player-time";current.textContent="00:00";
    const progress=document.createElement("input");progress.className="player-progress";progress.type="range";progress.min="0";progress.max="1000";progress.value="0";
    const total=document.createElement("span");total.className="player-time";total.textContent=time(data.duration);
    const mute=document.createElement("button");mute.className="player-control-button";mute.type="button";mute.innerHTML='<span class="material-symbols-outlined">volume_up</span>';
    const full=document.createElement("button");full.className="player-control-button";full.type="button";full.innerHTML='<span class="material-symbols-outlined">fullscreen</span>';
    controls.append(current,progress,total,mute,full);player.append(video,vignette,center,controls);host.appendChild(player);
    function toggle(){if(video.paused)video.play().catch(()=>{});else video.pause();}
    center.addEventListener("click",e=>{e.stopPropagation();toggle();});
    video.addEventListener("play",()=>{center.innerHTML='<span class="material-symbols-outlined">pause</span>';});
    video.addEventListener("pause",()=>{center.innerHTML='<span class="material-symbols-outlined">play_arrow</span>';});
    video.addEventListener("timeupdate",()=>{current.textContent=time(video.currentTime);if(Number.isFinite(video.duration)&&!progress.matches(":active"))progress.value=String(video.currentTime/video.duration*1000);});
    video.addEventListener("loadedmetadata",()=>{total.textContent=time(video.duration);});
    progress.addEventListener("input",()=>{if(Number.isFinite(video.duration))video.currentTime=Number(progress.value)/1000*video.duration;});
    mute.addEventListener("click",e=>{e.stopPropagation();video.muted=!video.muted;mute.innerHTML=video.muted?'<span class="material-symbols-outlined">volume_off</span>':'<span class="material-symbols-outlined">volume_up</span>';});
    full.addEventListener("click",e=>{e.stopPropagation();if(document.fullscreenElement)document.exitFullscreen?.();else player.requestFullscreen?.();});
    document.addEventListener("fullscreenchange",()=>{full.innerHTML=document.fullscreenElement?'<span class="material-symbols-outlined">fullscreen_exit</span>':'<span class="material-symbols-outlined">fullscreen</span>';});
    player.addEventListener("click",e=>{if(e.target.closest("button,input"))return;player.classList.toggle("controls-hidden");});
    let lastTap=0;
    let lastSkip=0;
    player.addEventListener("pointerup",e=>{if(e.pointerType!=="touch")return;const now=Date.now();if(now-lastTap<330){const rect=player.getBoundingClientRect();video.currentTime=Math.max(0,Math.min(video.duration||Infinity,video.currentTime+(e.clientX<rect.left+rect.width/2?-10:10)));lastSkip=now;lastTap=0;}else lastTap=now;});
    player.addEventListener("dblclick",e=>{if(e.target.closest("button,input")||Date.now()-lastSkip<400)return;const rect=player.getBoundingClientRect();video.currentTime=Math.max(0,Math.min(video.duration||Infinity,video.currentTime+(e.clientX<rect.left+rect.width/2?-10:10)));});
  }
  function time(seconds){const n=Math.max(0,Math.floor(Number(seconds)||0)),h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;return h?[h,m,s].map(v=>String(v).padStart(2,"0")).join(":"):[m,s].map(v=>String(v).padStart(2,"0")).join(":");}
  function card(label,value,opts){
    if(value===undefined||value===null||value==="")return;
    opts=opts||{};const el=document.createElement("article");el.className="metadata-card"+(opts.size?" "+opts.size:"");
    const title=document.createElement("span");title.className="metadata-label";title.textContent=label;
    const val=document.createElement("div");val.className="metadata-value";
    if(opts.link){const a=document.createElement("a");a.className="metadata-link";a.href=opts.link;a.target="_blank";a.rel="noopener";a.textContent=String(value);val.appendChild(a);}
    else if(opts.color){const row=document.createElement("div");row.className="metadata-color";const sw=document.createElement("i");sw.className="metadata-color-swatch";sw.style.backgroundColor=opts.color;const txt=document.createElement("span");txt.textContent=String(value);row.append(sw,txt);val.appendChild(row);}
    else val.textContent=String(value);
    el.append(title,val);if(opts.sub){const sub=document.createElement("span");sub.className="metadata-subvalue";sub.textContent=opts.sub;el.appendChild(sub);}metadata.appendChild(el);
  }
  function listCard(label,rows,size){
    rows=rows.filter(r=>r[1]!==undefined&&r[1]!==null&&r[1]!=="");if(!rows.length)return;
    const el=document.createElement("article");el.className="metadata-card "+(size||"wide");
    const title=document.createElement("span");title.className="metadata-label";title.textContent=label;
    const list=document.createElement("div");list.className="metadata-list";
    rows.forEach(r=>{const row=document.createElement("div");row.className="metadata-row";const a=document.createElement("span"),b=document.createElement("span");a.textContent=r[0];b.textContent=String(r[1]);row.append(a,b);list.appendChild(row);});
    el.append(title,list);metadata.appendChild(el);
  }
  function renderMetadata(d,kind){
    card("ID del recurso",d.id);
    card("Dimensiones",d.width&&d.height?d.width+" × "+d.height+" px":null,{sub:d.width&&d.height?"Relación de aspecto "+(d.width/d.height).toFixed(3)+":1":null});
    card("Página de Pexels",d.url,{link:d.url,size:"wide"});
    if(kind==="image"){
      card("Fotógrafo",d.photographer,{link:d.photographer_url,size:"wide"});card("ID del fotógrafo",d.photographer_id);
      card("Color promedio",d.avg_color,{color:d.avg_color});card("Texto alternativo",d.alt,{size:"full"});
      if(d.src)listCard("Variantes de imagen",Object.entries(d.src).map(entry=>[entry[0],entry[1]]),"full");
    }else{
      card("Duración",d.duration!==undefined?time(d.duration)+" ("+d.duration+" s)":null);card("Vista previa",d.image,{link:d.image,size:"wide"});
      card("Creador",d.user?.name,{link:d.user?.url,size:"wide"});card("ID del creador",d.user?.id);
      (d.video_files||[]).forEach((f,i)=>listCard("Archivo de video "+(i+1),[["Calidad",f.quality],["Formato",f.file_type],["Resolución",f.width&&f.height?f.width+" × "+f.height+" px":null],["FPS",f.fps],["ID",f.id],["Archivo",f.link]]));
      if(d.video_pictures?.length)listCard("Capturas disponibles",d.video_pictures.map((p,i)=>["Captura "+(p.nr??i+1),p.picture]),"full");
    }
  }
  function queryFor(d,kind){
    const parts=(d.url||"").split("/").filter(Boolean);let slug=parts[parts.length-1]||"";
    slug=slug.replace(/\.(html?|php)$/i,"").replace(/-\d+$/,"").replace(/\d+$/,"").replace(/-/g," ").trim();
    if(slug.length>2)return slug.split(/\s+/).slice(0,6).join(" ");
    if(kind==="image"&&d.alt)return d.alt.split(/\s+/).slice(0,6).join(" ");
    return "";
  }
  async function loadRelated(d,kind){
    const query=queryFor(d,kind);if(!query){relatedStatus.textContent="No hay términos suficientes para buscar recursos similares.";return;}
    related.hidden=false;relatedStatus.textContent="Cargando recursos…";document.getElementById("relatedTitle").textContent=kind==="image"?"Imágenes relacionadas":"Videos relacionados";
    try{
      const result=kind==="image"?await api.searchRelatedImages(query,16):await api.searchRelatedVideos(query,16);
      const items=kind==="image"?result.photos:result.videos;if(!items?.length){relatedStatus.textContent="No se encontraron recursos relacionados.";return;}
      const layout=new window.MasonryLayout(document.getElementById("relatedMasonry"),{gap:7});
      const skeletons=layout.addSkeletonItems(items.map(x=>({kind,aspectRatio:x.width&&x.height?x.width/x.height:(kind==="video"?16/9:4/3)})));
      const urls=items.map(x=>kind==="image"?x.src?.medium:x.video_pictures?.[0]?.picture);
      await Promise.all(urls.map(url=>new Promise(resolve=>{if(!url){resolve();return;}const im=new Image();im.onload=resolve;im.onerror=resolve;im.src=url;})));
      items.forEach((x,i)=>{
        const el=document.createElement("article");el.className="masonry-item resource-card";
        const im=document.createElement("img");im.src=urls[i]||"";im.alt=kind==="image"?(x.alt||"Imagen relacionada"):(x.user?.name||"Video relacionado");im.loading="eager";
        const mediaWidth=Number(x.width)>0?Number(x.width):4,mediaHeight=Number(x.height)>0?Number(x.height):3;
        im.width=mediaWidth;im.height=mediaHeight;im.style.aspectRatio=mediaWidth+" / "+mediaHeight;im.style.width="100%";im.style.height="auto";el.appendChild(im);
        const info=document.createElement("div");info.className=kind==="image"?"image-info":"video-info";const author=document.createElement("span");author.className=kind==="image"?"photographer":"videographer";author.textContent=kind==="image"?(x.photographer||"Pexels"):(x.user?.name||"Pexels");info.appendChild(author);el.appendChild(info);
        el.addEventListener("click",()=>{location.href="details.html?id="+encodeURIComponent(x.id)+"&type="+kind;});
        layout.replaceItem(skeletons[i],el);
      });
      relatedStatus.textContent="";
    }catch(error){console.error(error);relatedStatus.textContent="No se pudieron cargar los recursos relacionados.";}
  }
});