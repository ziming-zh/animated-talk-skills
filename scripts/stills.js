/* Every scene at every step as still pictures, on one scrolling overlay. Paste into the page's console
   (or the browser pane's JavaScript tool) to review layout at a glance; it works even when the pane is
   hidden, since nothing animates. Reload the page afterwards. It shows end states, not the motion. */
(() => {
const st=document.createElement('style');st.textContent='*{transition:none!important;animation-duration:0s!important;animation-delay:0s!important} #pv{position:fixed;inset:0;z-index:99;background:var(--paper);overflow:auto;padding:8px;display:flex;flex-wrap:wrap;align-content:flex-start;gap:8px} #pv figure{margin:0;position:relative;flex:0 0 calc(50% - 8px);height:0;padding-top:28%;overflow:hidden;border:1px solid var(--line)} #pv figure b{position:absolute;left:6px;top:4px;font:12px monospace;z-index:2}';
document.head.appendChild(st);
const pv=document.createElement('div');pv.id='pv';document.body.appendChild(pv);
function still(sc,k){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 1200 675');svg.setAttribute('class','active');svg.style.cssText='position:absolute;inset:0;width:100%;height:100%;opacity:1;visibility:visible';svg.innerHTML=sc.svg();svg.querySelectorAll('[data-s],[data-x],[data-m]').forEach(el=>{const d=el.dataset;if(d.s!=null||d.x!=null){el.classList.add('anim');if((d.s==null||+d.s<=k)&&(d.x==null||k<+d.x))el.classList.add('on');}if(d.m!=null&&k>=+d.m)el.classList.add('moved');if(d.count!=null)el.textContent=d.fmt.replace('{}',d.count);});return svg}
SCENES.forEach(sc=>{for(let k=0;k<sc.steps.length;k++){const f=document.createElement('figure');f.className='stage';f.innerHTML=`<b>${sc.id} ${k}</b>`;f.appendChild(still(sc,k));pv.appendChild(f)}});
return pv.children.length;
})()
