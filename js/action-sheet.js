class ResourceActionSheet {
  constructor() {
    this.overlay = document.createElement("div");
    this.overlay.className = "action-sheet-overlay";
    this.overlay.setAttribute("aria-hidden", "true");
    this.overlay.innerHTML = `
      <section class="action-sheet" role="dialog" aria-modal="true" aria-label="Acciones del elemento">
        <button class="action-sheet-close" type="button" aria-label="Cerrar"><span class="material-symbols-outlined" translate="no">close</span></button>
        <div class="action-sheet-preview"><img class="action-sheet-thumbnail" alt="Vista previa del elemento seleccionado"></div>
        <div class="action-sheet-actions">
          <button class="action-sheet-action" type="button" data-action="copy"><span class="material-symbols-outlined" translate="no">link</span><span>Copiar enlace</span></button>
          <button class="action-sheet-action" type="button" data-action="download"><span class="material-symbols-outlined" translate="no">download</span><span class="action-label">Descargar</span></button>
          <button class="action-sheet-action" type="button" data-action="maximum"><span class="material-symbols-outlined" translate="no">high_quality</span><span>Descargar con calidad máxima</span></button>
          <button class="action-sheet-action" type="button" data-action="share"><span class="material-symbols-outlined" translate="no">share</span><span class="share-label">Compartir</span></button>
        </div>
      </section>`;
    document.body.appendChild(this.overlay);
    this.sheet = this.overlay.querySelector(".action-sheet");
    this.preview = this.overlay.querySelector(".action-sheet-thumbnail");
    this.overlay.addEventListener("click", e => { if (e.target === this.overlay) this.close(); });
    this.sheet.querySelector(".action-sheet-close").addEventListener("click", () => this.close());
    this.sheet.querySelectorAll("[data-action]").forEach(b => b.addEventListener("click", () => this.run(b.dataset.action)));
    document.addEventListener("keydown", e => { if (e.key === "Escape" && this.overlay.classList.contains("show")) this.close(); });
  }
  open(resource, type, thumbnail) {
    this.resource = resource; this.type = type; this.preview.src = thumbnail || "";
    this.preview.alt = type === "video" ? "Portada del video seleccionado" : (resource.alt || "Imagen seleccionada");
    this.sheet.querySelector(".action-label").textContent = type === "video" ? "Descargar video" : "Descargar imagen";
    this.sheet.querySelector(".share-label").textContent = type === "video" ? "Compartir video" : "Compartir imagen";
    this.overlay.classList.add("show"); this.overlay.setAttribute("aria-hidden", "false");
    document.body.classList.add("action-sheet-open");
  }
  close() {
    this.overlay.classList.remove("show"); this.overlay.setAttribute("aria-hidden", "true");
    document.body.classList.remove("action-sheet-open");
  }
  getVideoFile(data, maximum) {
    const files = (data.video_files || []).filter(f => f && f.link && (!f.file_type || f.file_type.includes("mp4")));
    const sized = files.filter(f => Number(f.width) > 0 && Number(f.height) > 0);
    if (!sized.length) return files[0] || null;
    const pool = maximum ? sized : sized.filter(f => f.width * f.height <= 1920 * 1080);
    return (pool.length ? pool : sized).slice().sort((a,b) => b.width*b.height-a.width*a.height)[0];
  }
  async run(action) {
    const r=this.resource,t=this.type;if(!r||!t)return;
    const std=t==="video"?this.getVideoFile(r,false):null,max=t==="video"?this.getVideoFile(r,true):null;
    const standard=t==="image"?(r.src?.large||r.src?.medium||r.src?.original):std?.link;
    const highest=t==="image"?(r.src?.original||r.src?.large):max?.link;
    const page=r.url||(t==="image"?r.src?.original:std?.link);
    try {
      if(action==="copy"){if(!page)throw new Error("Enlace no disponible.");await navigator.clipboard.writeText(page);this.feedback("Enlace copiado");}
      if(action==="download"||action==="maximum"){
        const url=action==="maximum"?highest:standard;if(!url)throw new Error("Archivo no disponible.");
        this.download(url,(t==="video"?"pexels_video_":"pexels_")+r.id+(action==="maximum"?"_max":"")+(t==="video"?".mp4":".jpg"),t);this.close();
      }
      if(action==="share"){
        if(!page)throw new Error("Enlace no disponible.");
        if(navigator.share){await navigator.share({title:t==="video"?"Video de Pexels":(r.alt||"Imagen de Pexels"),text:"Mira este recurso en Unluma.",url:page});this.close();}
        else{await navigator.clipboard.writeText(page);this.feedback("Enlace copiado");}
      }
    } catch(e){if(e.name!=="AbortError"){console.error(e);this.feedback(e.message||"No se pudo completar la acción");}}
  }
  download(url,name,type) {
    if(type==="video"){const a=document.createElement("a");a.href=url;a.download=name;a.rel="noopener";document.body.appendChild(a);a.click();a.remove();return;}
    fetch(url).then(r=>{if(!r.ok)throw new Error("Download failed");return r.blob();}).then(blob=>{
      const objectUrl=URL.createObjectURL(blob),a=document.createElement("a");a.href=objectUrl;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);
    }).catch(e=>{console.error(e);this.feedback("No se pudo descargar el recurso");});
  }
  feedback(message) {
    let el=document.querySelector(".action-sheet-feedback");
    if(!el){el=document.createElement("div");el.className="action-sheet-feedback";document.body.appendChild(el);}
    el.textContent=message;el.classList.add("show");clearTimeout(this.feedbackTimeout);
    this.feedbackTimeout=setTimeout(()=>el.classList.remove("show"),2200);
  }
}

// Exposición explícita para otras páginas que cargan este archivo como script clásico.
window.ResourceActionSheet = ResourceActionSheet;
