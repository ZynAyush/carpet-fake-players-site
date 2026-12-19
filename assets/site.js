(() => {
  const root=document.documentElement;
  const BASE="/carpet-fake-players-site/";
  const read=(k,d)=>{try{return localStorage.getItem(k)||d}catch(_){return d}};
  const write=(k,v)=>{try{localStorage.setItem(k,v)}catch(_){}};
  const themeOrder=["dark","light","oled"];
  const setTheme=mode=>{
    const next=themeOrder.includes(mode)?mode:"dark";
    root.classList.add("theme-switching");
    root.classList.toggle("light",next==="light");
    root.classList.toggle("dark",next==="dark");
    root.classList.toggle("oled",next==="oled");
    root.dataset.theme=next;
    root.style.colorScheme=next==="light"?"light":"dark";
    const themeMeta=document.querySelector('meta[name="theme-color"]');
    if(themeMeta)themeMeta.content=next==="light"?"#ffffff":next==="oled"?"#000000":"#1b1b1f";
    write("cfp-theme",next);
    const nextMode=themeOrder[(themeOrder.indexOf(next)+1)%themeOrder.length];
    const labels={dark:"Dark",light:"Light",oled:"OLED"};
    document.querySelectorAll("[data-theme-toggle]").forEach(b=>{
      b.title=`Appearance: ${labels[next]}. Switch to ${labels[nextMode]}.`;
      b.dataset.theme=next;
      b.setAttribute("aria-label",b.title);
      b.setAttribute("aria-pressed","true");
      const text=b.querySelector("[data-theme-label]");if(text)text.textContent=labels[next];
    });
    requestAnimationFrame(()=>requestAnimationFrame(()=>root.classList.remove("theme-switching")));
  };
  setTheme(read("cfp-theme","dark"));

  // Independent seasonal snowfall overlay; it does not change the selected color theme.
  let snowFrame=0,snowCanvas=null,snowCtx=null,snowflakes=[],snowResize=null;
  const snowEnabled=()=>read("cfp-snow","off")==="on";
  const updateSnowButtons=enabled=>document.querySelectorAll("[data-snow-toggle]").forEach(b=>{b.setAttribute("aria-pressed",String(enabled));b.setAttribute("aria-label",`Snowfall ${enabled?"on":"off"}. Turn ${enabled?"off":"on"}.`);b.title=`Snowfall: ${enabled?"On":"Off"}`;const state=b.querySelector("[data-snow-state]");if(state)state.textContent=enabled?"On":"Off";});
  const stopSnow=()=>{if(snowFrame)cancelAnimationFrame(snowFrame);snowFrame=0;if(snowResize)window.removeEventListener("resize",snowResize);snowResize=null;snowCanvas?.remove();snowCanvas=null;snowCtx=null;snowflakes=[];};
  const startSnow=()=>{if(snowCanvas||!snowEnabled()||matchMedia("(prefers-reduced-motion: reduce)").matches)return;snowCanvas=document.createElement("canvas");snowCanvas.className="cfp-snowfall";snowCanvas.setAttribute("aria-hidden","true");document.body.append(snowCanvas);snowCtx=snowCanvas.getContext("2d",{alpha:true});if(!snowCtx){stopSnow();return;}
    const resize=()=>{const dpr=Math.min(devicePixelRatio||1,1.5);snowCanvas.width=Math.round(innerWidth*dpr);snowCanvas.height=Math.round(innerHeight*dpr);snowCanvas.style.width=innerWidth+"px";snowCanvas.style.height=innerHeight+"px";snowCtx.setTransform(dpr,0,0,dpr,0,0);const count=Math.min(95,Math.max(28,Math.round(innerWidth/13)));snowflakes=Array.from({length:count},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:1+Math.random()*2.1,v:.45+Math.random()*1.1,w:.25+Math.random()*.65,p:Math.random()*Math.PI*2}));};
    snowResize=resize;resize();window.addEventListener("resize",snowResize,{passive:true});let last=0;const draw=t=>{if(!snowCanvas||!snowEnabled())return;if(document.hidden){snowFrame=requestAnimationFrame(draw);return;}const dt=Math.min(2,(t-last)/16.67||1);last=t;snowCtx.clearRect(0,0,innerWidth,innerHeight);snowCtx.fillStyle=root.dataset.theme==="light"?"rgba(91,112,130,.58)":"rgba(235,246,255,.78)";snowCtx.beginPath();for(const f of snowflakes){f.y+=f.v*dt;f.x+=Math.sin(t*.00045+f.p)*f.w*dt;if(f.y>innerHeight+5){f.y=-5;f.x=Math.random()*innerWidth;}if(f.x>innerWidth+5)f.x=-5;if(f.x< -5)f.x=innerWidth+5;snowCtx.moveTo(f.x+f.r,f.y);snowCtx.arc(f.x,f.y,f.r,0,Math.PI*2);}snowCtx.fill();snowFrame=requestAnimationFrame(draw);};snowFrame=requestAnimationFrame(draw);
  };
  const setSnow=enabled=>{write("cfp-snow",enabled?"on":"off");updateSnowButtons(enabled);if(enabled)startSnow();else stopSnow();};
  const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
  document.querySelectorAll("[data-snow-toggle]").forEach(b=>{b.disabled=reducedMotion.matches;b.addEventListener("click",()=>{if(!reducedMotion.matches)setSnow(!snowEnabled());});});
  updateSnowButtons(snowEnabled()&&!reducedMotion.matches);if(snowEnabled()&&!reducedMotion.matches)startSnow();
  reducedMotion.addEventListener?.("change",e=>{document.querySelectorAll("[data-snow-toggle]").forEach(b=>b.disabled=e.matches);if(e.matches){stopSnow();updateSnowButtons(false);}else if(snowEnabled()){updateSnowButtons(true);startSnow();}});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&snowEnabled()&&!snowCanvas)startSnow();});

  const closeFlyouts=except=>{
    document.querySelectorAll(".VPNavFlyout.open").forEach(f=>{if(f!==except){f.classList.remove("open");f.querySelector(":scope > button")?.setAttribute("aria-expanded","false")}});
  };
  document.querySelectorAll("[data-flyout]").forEach(f=>{
    const b=f.querySelector(":scope > button");
    b?.addEventListener("click",e=>{
      e.stopPropagation();
      const open=!f.classList.contains("open");
      closeFlyouts(f);
      f.classList.toggle("open",open);
      b.setAttribute("aria-expanded",String(open));
    });
  });
  document.addEventListener("click",e=>{if(!e.target.closest(".VPNavFlyout"))closeFlyouts()});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeFlyouts();closeSearch();closeMobileNav();closeSidebar()}});
  document.querySelectorAll("[data-theme-toggle]").forEach(b=>b.addEventListener("click",()=>{
    const current=themeOrder.indexOf(root.dataset.theme||"dark");
    setTheme(themeOrder[(current+1)%themeOrder.length]);
  }));

  const mobileNav=document.querySelector("[data-mobile-nav]");
  const hamburger=document.querySelector("[data-mobile-nav-toggle]");
  const closeMobileNav=()=>{
    mobileNav?.classList.remove("open");
    hamburger?.setAttribute("aria-expanded","false");
    document.body.classList.remove("nav-screen-open");
  };
  hamburger?.addEventListener("click",()=>{
    const open=!mobileNav.classList.contains("open");
    closeFlyouts();
    mobileNav.classList.toggle("open",open);
    hamburger.setAttribute("aria-expanded",String(open));
    document.body.classList.toggle("nav-screen-open",open);
  });
  mobileNav?.querySelectorAll("a").forEach(a=>a.addEventListener("click",closeMobileNav));

  const sidebar=document.querySelector(".VPSidebar");
  const sidebarBackdrop=document.querySelector("[data-sidebar-backdrop]");
  const sidebarToggle=document.querySelector("[data-sidebar-toggle]");
  const openSidebar=()=>{
    sidebar?.classList.add("open");
    sidebarBackdrop?.classList.add("open");
    sidebarToggle?.setAttribute("aria-expanded","true");
    document.body.classList.add("sidebar-open");
  };
  const closeSidebar=()=>{
    sidebar?.classList.remove("open");
    sidebarBackdrop?.classList.remove("open");
    sidebarToggle?.setAttribute("aria-expanded","false");
    document.body.classList.remove("sidebar-open");
  };
  sidebarToggle?.addEventListener("click",openSidebar);
  sidebarBackdrop?.addEventListener("click",closeSidebar);
  sidebar?.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>{if(innerWidth<=959)closeSidebar()}));
  window.addEventListener("resize",()=>{if(innerWidth>959)closeSidebar()});

  const searchDialog=document.querySelector("#VPDocSearch");
  const searchInput=document.querySelector("#VPDocSearchInput");
  const searchResults=document.querySelector("#VPDocSearchResults");
  const searchOpen=()=>{if(!searchDialog)return;closeMobileNav();closeFlyouts();if(!searchDialog.open)searchDialog.showModal();setTimeout(()=>searchInput?.focus(),25)};
  const closeSearch=()=>{if(searchDialog?.open)searchDialog.close()};
  document.querySelectorAll("[data-search-open]").forEach(b=>b.addEventListener("click",searchOpen));
  document.querySelectorAll("[data-search-close]").forEach(b=>b.addEventListener("click",closeSearch));
  document.addEventListener("keydown",e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();searchOpen()}});
  const searchIndex=[
    ["Documentation overview","Start here","docs/"],
    ["Installation","Getting started","docs/getting-started/"],
    ["First steps","Getting started","docs/getting-started/#first-steps"],
    ["Commands","Reference","docs/commands/"],
    ["Permissions","Reference","docs/permissions/"],
    ["Configuration","Reference","docs/configuration/"],
    ["Compatibility","Reference","docs/compatibility/"],
    ["Build from source","More","docs/building/"],
    ["Troubleshooting","More","docs/troubleshooting/"],
    ["Release verification","More","docs/troubleshooting/#release-verification"],
    ["Release history","Releases","changelog/"],
    ["Download latest build","Downloads","https://modrinth.com/plugin/carpetfakeplayer"]
  ];
  let activeResult=-1;
  const renderResults=q=>{
    if(!searchResults)return;
    const words=q.toLowerCase().split(/\s+/).filter(Boolean);
    const matches=searchIndex.filter(row=>words.every(w=>(row[0]+" "+row[1]).toLowerCase().includes(w)));
    searchResults.innerHTML="";
    activeResult=-1;
    if(!matches.length){const empty=document.createElement("div");empty.className="DocSearch-Empty";empty.textContent="No matching pages. Try another search.";searchResults.append(empty);return}
    matches.forEach((row,i)=>{
      const a=document.createElement("a");a.href=row[2];a.className="DocSearch-Result";a.setAttribute("data-result-index",String(i));
      const label=document.createElement("span");label.textContent=row[0];
      const meta=document.createElement("small");meta.textContent=row[1];
      a.append(label,meta);searchResults.append(a);
    });
  };
  searchInput?.addEventListener("input",()=>renderResults(searchInput.value.trim()));
  searchInput?.addEventListener("keydown",e=>{
    const items=[...searchResults.querySelectorAll("a")];
    if(e.key==="ArrowDown"||e.key==="ArrowUp"){
      e.preventDefault();activeResult=(activeResult+(e.key==="ArrowDown"?1:-1)+items.length)%items.length;
      items.forEach((a,i)=>a.setAttribute("aria-selected",String(i===activeResult)));
      items[activeResult]?.scrollIntoView({block:"nearest"});
    }else if(e.key==="Enter"&&items.length){
      const chosen=items[activeResult>=0?activeResult:0];if(chosen)location.href=chosen.href;
    }
  });
  renderResults("");
  document.querySelectorAll(".DocSearch-Result").forEach(a=>a.addEventListener("click",()=>closeSearch()));

  document.querySelectorAll(".VPDocSection pre").forEach(pre=>{
    if(pre.parentElement?.classList.contains("VPCodeBlock"))return;
    const wrap=document.createElement("div");wrap.className="VPCodeBlock";
    pre.parentNode.insertBefore(wrap,pre);wrap.append(pre);
    const b=document.createElement("button");b.className="VPCodeCopy";b.type="button";b.textContent="Copy";
    const code=pre.querySelector("code");b.setAttribute("data-copy",code?.innerText||pre.innerText);wrap.append(b);
    b.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(b.dataset.copy);b.textContent="Copied"}catch(_){b.textContent="Failed"}setTimeout(()=>b.textContent="Copy",1100)});
  });

  const toc=document.querySelector("#VPDocToc");
  if(toc){
    const article=document.querySelector(".VPDoc .main");
    const headings=[...(article?.querySelectorAll("h2,h3")||[])];
    toc.innerHTML="";
    headings.forEach((h,i)=>{
      if(!h.id)h.id="section-"+i;
      const a=document.createElement("a");a.href="#"+h.id;a.textContent=h.textContent.trim();a.className=h.tagName==="H3"?"level-3":"";
      toc.append(a);
    });
    const tocLinks=[...toc.querySelectorAll("a")];
    if("IntersectionObserver"in window){
      const io=new IntersectionObserver(entries=>{
        const visible=entries.filter(x=>x.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top)[0];
        if(!visible)return;tocLinks.forEach(a=>a.classList.toggle("active",a.hash==="#"+visible.target.id));
      },{rootMargin:"-100px 0px -70% 0px",threshold:0});
      headings.forEach(h=>io.observe(h));
    }
  }

  const back=document.querySelector("[data-backtop]");
  const syncBack=()=>back?.classList.toggle("visible",scrollY>550);
  addEventListener("scroll",syncBack,{passive:true});
  back?.addEventListener("click",()=>scrollTo({top:0,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"}));
  syncBack();

  const current=location.pathname.replace(/\/+$/,"");
  document.querySelectorAll(".VPSidebar a[data-path]").forEach(a=>{
    if(a.dataset.path.replace(/\/+$/,"")===current){a.classList.add("active");a.setAttribute("aria-current","page")}
  });
  document.querySelectorAll("[data-nav-route]").forEach(a=>{
    const path=a.getAttribute("href");
    if(path&&location.pathname===path)a.classList.add("active");
  });

  // Copy the displayed command examples without leaving the homepage.
  document.querySelectorAll("[data-copy-command]").forEach(button=>{
    button.addEventListener("click",async()=>{
      const command=button.getAttribute("data-copy-command")||"";
      const feedback=button.closest(".terminal")?.querySelector(".terminal-feedback");
      try{
        if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(command);}
        else{
          const field=document.createElement("textarea");field.value=command;field.setAttribute("readonly","");
          field.style.position="fixed";field.style.opacity="0";document.body.appendChild(field);field.select();
          const copied=document.execCommand("copy");field.remove();if(!copied)throw new Error("Copy unavailable");
        }
        if(feedback)feedback.textContent="COPIED";
        button.textContent="Copied";
        window.setTimeout(()=>{button.textContent="Copy";if(feedback)feedback.textContent="READY";},1400);
      }catch(_){if(feedback)feedback.textContent="SELECT COMMAND TO COPY";button.classList.remove("cfp-shake");void button.offsetWidth;button.classList.add("cfp-shake");}
    });
  });

  // Subtle directional reveal: transforms only, never layout-position animation.
  const motionTargets=[...document.querySelectorAll(".VPFeature,.doc-guide-grid>a,.VPDoc .custom-block")];
  if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&"IntersectionObserver"in window){
    motionTargets.forEach((el,i)=>{el.classList.add("motion-reveal");el.dataset.motionDirection=i%2?"right":"up";});
    const revealObserver=new IntersectionObserver(entries=>entries.forEach(entry=>{
      if(entry.isIntersecting){entry.target.classList.add("is-visible");revealObserver.unobserve(entry.target);}
    }),{threshold:.08,rootMargin:"0px 0px -32px 0px"});
    motionTargets.forEach(el=>revealObserver.observe(el));
  }
  // Shared error feedback for controls that report a failed action.
  document.querySelectorAll("[data-error-state]").forEach(el=>el.addEventListener("cfp:error",()=>{
    el.classList.remove("cfp-shake");void el.offsetWidth;el.classList.add("cfp-shake");
  }));
})();

// Render the real 64x64 player skin as a complete front-facing Minecraft model.
(() => {
  const skinUrl = "/carpet-fake-players-site/assets/zynayush-skin.png?v=11";
  const initialized = new WeakMap();
  const createViewer = (canvas) => {
    if (!window.skinview3d || initialized.has(canvas)) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return; // wait until the mobile menu is visible
    try {
      const width = Math.round(rect.width * (window.devicePixelRatio > 1 ? 1 : 1));
      const height = Math.round(rect.height * (window.devicePixelRatio > 1 ? 1 : 1));
      const viewer = new skinview3d.SkinViewer({canvas, width, height});
      viewer.controls.enableRotate = false;
      viewer.controls.enableZoom = false;
      viewer.playerObject.rotation.y = 0;
      viewer.camera.position.set(0, 16, 52);
      viewer.camera.lookAt(0, 16, 0);
      viewer.zoom = 0.78;
      initialized.set(canvas, viewer);
      viewer.loadSkin(skinUrl).catch(() => canvas.closest(".cfp-skin-render,.bot-preview")?.classList.add("skin-render-fallback"));
      if (typeof viewer.resize === "function") viewer.resize();
    } catch (error) {
      canvas.closest(".cfp-skin-render,.bot-preview")?.classList.add("skin-render-fallback");
    }
  };
  const renderVisible = () => document.querySelectorAll(".cfp-skin-viewer").forEach(createViewer);
  const boot = () => {
    renderVisible();
    const nav = document.querySelector("[data-mobile-nav]");
    if (nav && "MutationObserver" in window) {
      new MutationObserver(() => { if (nav.classList.contains("open")) requestAnimationFrame(() => requestAnimationFrame(renderVisible)); })
        .observe(nav, {attributes:true, attributeFilter:["class"]});
    }
    window.addEventListener("resize", renderVisible, {passive:true});
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, {once:true}); else boot();
})();
