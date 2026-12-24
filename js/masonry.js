class MasonryLayout {
 constructor(container, options = {}) {
  this.container=container; this.gap=Number.isFinite(options.gap)?options.gap:7;
  this.columns=2; this.columnWidth=0; this.columnHeights=[]; this.items=[];
  this.lastContainerWidth=0; this.resizeObserver=null; this.init();
 }
 init() {
  this.container.style.position='relative'; this.calculateColumns();
  this.lastContainerWidth=this.container.clientWidth;
  if ('ResizeObserver' in window) {
   // Observar el contenedor padre evita reaccionar a los cambios de altura
   // que el propio Masonry aplica sobre su contenedor.
   this.resizeFrame=null;
   this.resizeObserver=new ResizeObserver(()=>{
    if(this.resizeFrame!==null)return;
    this.resizeFrame=requestAnimationFrame(()=>{
     this.resizeFrame=null;
     const width=this.container.clientWidth;
     if(Math.abs(width-this.lastContainerWidth)>1)this.handleResize();
    });
   });
   this.resizeObserver.observe(this.container.parentElement||this.container);
  } else window.addEventListener('resize',this.debounce(this.handleResize.bind(this),150));
 }
 debounce(fn,wait){let timer;return(...args)=>{clearTimeout(timer);timer=setTimeout(()=>fn(...args),wait);};}
 calculateColumns(){
  const width=this.container.clientWidth||window.innerWidth;
  if(width<640)this.columns=2;else if(width<900)this.columns=3;else if(width<1200)this.columns=4;else if(width<1536)this.columns=5;else this.columns=6;
  const containerWidth=this.container.clientWidth||width;
  this.columnWidth=Math.max(0,(containerWidth-this.gap*(this.columns-1))/this.columns);
  return {columns:this.columns,columnWidth:this.columnWidth};
 }
 createColumns(){this.calculateColumns();this.container.replaceChildren();this.columnHeights=Array(this.columns).fill(0);this.items=[];this.container.style.height='0px';this.container.style.position='relative';this.lastContainerWidth=this.container.clientWidth;}
 addItems(elements){elements.forEach(element=>this.addItem(element));}
 addItem(element,options={}){
  element.style.position='absolute';element.style.width=`${this.columnWidth}px`;element.style.margin='0';
  let columnIndex=0,minHeight=this.columnHeights[0]||0;
  for(let i=1;i<this.columns;i++){if((this.columnHeights[i]||0)<minHeight){minHeight=this.columnHeights[i]||0;columnIndex=i;}}
  const itemRef={element,columnIndex,top:minHeight,height:Number(options.reservedHeight)>0?Number(options.reservedHeight):0,finalHeight:false};
  this.items.push(itemRef);this.container.appendChild(element);this.positionItem(itemRef);
  if(itemRef.height<=0)itemRef.height=Math.max(0,element.offsetHeight);
  if(itemRef.height>0){itemRef.finalHeight=true;this.reflowColumn(columnIndex);}else requestAnimationFrame(()=>this.measureItem(itemRef));
  return element;
 }
 positionItem(ref){ref.element.style.left=`${ref.columnIndex*(this.columnWidth+this.gap)}px`;ref.element.style.top=`${ref.top}px`;ref.element.style.width=`${this.columnWidth}px`;}
 measureItem(ref){if(!this.items.includes(ref))return;const height=ref.element.offsetHeight;if(height>0&&Math.abs(height-ref.height)>0.5){ref.height=height;ref.finalHeight=true;this.reflowColumn(ref.columnIndex);}}
 reflowColumn(columnIndex){
  let top=0;
  this.items.filter(item=>item.columnIndex===columnIndex).forEach(item=>{item.top=top;this.positionItem(item);top+=item.height+this.gap;});
  this.columnHeights[columnIndex]=top;this.updateContainerHeight();
 }
 replaceItem(previousElement,nextElement){
  const ref=this.items.find(item=>item.element===previousElement);if(!ref||!previousElement.parentNode)return false;
  nextElement.style.position='absolute';nextElement.style.width=`${this.columnWidth}px`;nextElement.style.left=previousElement.style.left;nextElement.style.top=previousElement.style.top;nextElement.style.margin='0';
  previousElement.replaceWith(nextElement);ref.element=nextElement;
  const height=nextElement.offsetHeight;
  if(height>0){ref.height=height;ref.finalHeight=true;this.reflowColumn(ref.columnIndex);}else requestAnimationFrame(()=>this.measureItem(ref));
  return true;
 }
 removeItem(element){const index=this.items.findIndex(item=>item.element===element);if(index<0)return false;const [ref]=this.items.splice(index,1);ref.element.remove();this.reflowColumn(ref.columnIndex);return true;}
 updateContainerHeight(){const max=Math.max(0,...this.columnHeights);this.container.style.height=`${Math.max(0,max-(this.items.length?this.gap:0))}px`;}
 handleResize(){
  const oldColumns=this.columns,oldWidth=this.columnWidth;this.calculateColumns();this.lastContainerWidth=this.container.clientWidth;
  if(oldColumns!==this.columns){this.reorganize();return;}
  if(Math.abs(oldWidth-this.columnWidth)>1){
   this.items.forEach(ref=>{
    ref.element.style.width=`${this.columnWidth}px`;
    const measured=ref.element.offsetHeight;
    if(measured>0)ref.height=measured;
   });
   for(let column=0;column<this.columns;column++)this.reflowColumn(column);
  }
 }
 reorganize(){
  const elements=this.items.map(item=>item.element);this.items=[];this.columnHeights=Array(this.columns).fill(0);this.container.style.height='0px';
  elements.forEach(element=>{element.style.left='';element.style.top='';element.style.width='';this.addItem(element);});
 }
 getTotalHeight(){return Math.max(0,...this.columnHeights);}
 createSkeletonItem(descriptor={}){
  const ratio=Number(descriptor.aspectRatio)>0?Number(descriptor.aspectRatio):(descriptor.kind==='video'?16/9:4/3);
  const kind=descriptor.kind==='video'?'video':'image',contentHeight=kind==='video'?35:40;
  const element=document.createElement('div');element.className=`masonry-item masonry-skeleton-card skeleton-${kind}`;element.setAttribute('aria-hidden','true');
  const media=document.createElement('div');media.className='skeleton-media';media.style.aspectRatio=String(ratio);
  const meta=document.createElement('div');meta.className='skeleton-meta';meta.style.height=`${contentHeight}px`;
  element.append(media,meta);
  return {element,reservedHeight:this.columnWidth/ratio+45};
 }
 addSkeletonItems(descriptors=[]){return descriptors.map(descriptor=>{const skeleton=this.createSkeletonItem(descriptor);this.addItem(skeleton.element,{reservedHeight:skeleton.reservedHeight});return skeleton.element;});}
 setAlgorithm(){}
 getLayoutStats(){return {totalItems:this.items.length,columns:this.columns,columnHeights:[...this.columnHeights],algorithm:'pinterest-absolute'};}
 forceRedistribution(){this.reorganize();}
}

// Layout compartido por el feed y los recursos relacionados.
window.MasonryLayout = MasonryLayout;
