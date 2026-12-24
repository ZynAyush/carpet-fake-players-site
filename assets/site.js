(() => {
  const root=document.documentElement;
  const BASE="/carpetfakeplayer/";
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
    if(themeMeta)themeMeta.content=next==="light"?"#e7eff7":next==="oled"?"#000000":"#1b1b1f";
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

  // Cursor spotlight: persistent preference with a visible desktop/mobile control.
  const spotlightButtons=document.querySelectorAll('[data-spotlight-toggle]');
  const setSpotlight=enabled=>{
    root.classList.toggle('spotlight-off',!enabled);
    spotlightButtons.forEach(button=>{
      button.setAttribute('aria-pressed',String(enabled));
      button.setAttribute('aria-label',`Cursor spotlight: ${enabled?'On':'Off'}. Turn ${enabled?'off':'on'}.`);
      button.title=`Cursor spotlight: ${enabled?'On':'Off'}`;
      const state=button.querySelector('[data-spotlight-state]');
      if(state)state.textContent=enabled?'On':'Off';
    });
    try{localStorage.setItem('cfp-spotlight',enabled?'on':'off')}catch(_){}
  };
  let spotlightEnabled=true;
  try{spotlightEnabled=localStorage.getItem('cfp-spotlight')!=='off'}catch(_){}
  setSpotlight(spotlightEnabled);
  spotlightButtons.forEach(button=>button.addEventListener('click',()=>setSpotlight(root.classList.contains('spotlight-off'))));
  if(matchMedia('(hover:hover) and (pointer:fine)').matches){
    let lastSpotlightUpdate=0;
    document.addEventListener('pointermove',e=>{
      if(e.pointerType&&e.pointerType!=='mouse')return;
      const now=performance.now();
      if(now-lastSpotlightUpdate<16)return;
      lastSpotlightUpdate=now;
      root.style.setProperty('--spot-x',e.clientX+'px');
      root.style.setProperty('--spot-y',e.clientY+'px');
    },{passive:true});
    document.addEventListener('pointerleave',()=>{
      root.style.setProperty('--spot-x','50%');
      root.style.setProperty('--spot-y','18%');
    });
  }

  // Christmas mode: upstream xmas-mode library, one fixed preset, no settings UI.
  // Track only stable, visible showcase surfaces. Avoid navbar controls and animated buttons.
  const xmasCapSelector='[data-xmas-cap]';
  const xmasCapTargets='.VPFeature,.VPCard,.CFPHeroVisual,.cfp-skin-panel,.VPDoc .custom-block,.VPDoc pre,.VPDoc blockquote,.VPDoc table,.VPDoc .VPDocSection > h2,.VPDoc .VPDocSection > h3,.doc-guide-grid>a,.VPDocNav a,.VPDocFooter a';
  document.querySelectorAll(xmasCapTargets).forEach(el=>el.setAttribute('data-xmas-cap',''));
  document.querySelectorAll('.skin-head-logo').forEach(el=>el.setAttribute('data-xmas-hat',''));
  const xmasDecorations=window.XmasMode?window.XmasMode.init({
    force:true,persist:false,intensity:'heavy',snow:true,snowColor:'auto',lights:false,caps:xmasCapSelector,hat:'[data-xmas-hat]',avoid:'.VPNavBar,.VPNavScreen',toggle:false,respectReducedMotion:true
  }):null;
  // Keep the control available, but start with decorations disabled on every page.
  if(xmasDecorations)xmasDecorations.disable();
  const snowIsOn=()=>!!(xmasDecorations&&xmasDecorations.enabled);
  const updateSnowButtons=enabled=>{
    root.classList.toggle('snow-mode',enabled);
    document.querySelectorAll('[data-snow-toggle]').forEach(b=>{
      b.setAttribute('aria-pressed',String(enabled));
      b.setAttribute('aria-label',`Christmas mode ${enabled?'on':'off'}. Turn ${enabled?'off':'on'}.`);
      b.title=`Christmas mode: ${enabled?'On':'Off'}`;
      const state=b.querySelector('[data-snow-state]');if(state)state.textContent=enabled?'On':'Off';
      b.classList.toggle('is-active',enabled);
    });
  };
  updateSnowButtons(snowIsOn());
  document.querySelectorAll('[data-snow-toggle]').forEach(b=>b.addEventListener('click',()=>{
    if(!xmasDecorations)return;
    xmasDecorations.toggle();
    updateSnowButtons(snowIsOn());
  }));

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
  // Keep the Minecraft skin showcase on the page itself, not inside the mobile sidebar.
  mobileNav?.querySelector(".cfp-skin-panel")?.remove();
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
    ["Download latest build","Downloads","https://modrinth.com/plugin/carpetfakeplayerss"]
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
  const skinUrl = "/carpetfakeplayer/assets/zynayush-skin.png?v=11";
  const initialized = new WeakMap();
  const createViewer = (canvas) => {
    if (!window.skinview3d || initialized.has(canvas)) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return; // wait until the mobile menu is visible
    try {
      const width = Math.round(rect.width);
      const height = Math.round(rect.height);
      const viewer = new skinview3d.SkinViewer({canvas, width, height});
      viewer.controls.enableRotate = false;
      viewer.controls.enableZoom = false;
      viewer.playerObject.rotation.y = 0;
      viewer.camera.position.set(0, 16, 38);
      viewer.camera.lookAt(0, 16, 0);
      viewer.zoom = 0.98;
      viewer.controls.enableRotate = true;
      viewer.controls.enablePan = false;
      viewer.controls.enableDamping = true;
      viewer.controls.dampingFactor = 0.08;
      viewer.controls.autoRotate = true;
      viewer.controls.autoRotateSpeed = 0.75;
      if (skinview3d.WalkingAnimation) { viewer.animation = new skinview3d.WalkingAnimation(); viewer.animation.speed = 0.32; }
      initialized.set(canvas, viewer);
      viewer.loadSkin(skinUrl,{model:"default"}).catch(() => canvas.closest(".cfp-skin-render,.bot-preview")?.classList.add("skin-render-fallback"));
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

  // Copy command examples with accessible feedback.
  document.querySelectorAll('[data-copy]').forEach(button=>{
    button.addEventListener('click',async()=>{
      const value=button.getAttribute('data-copy')||'';
      try{
        await navigator.clipboard.writeText(value);
        button.textContent='COPIED';
        button.setAttribute('aria-label','Command copied');
        window.setTimeout(()=>{button.textContent='COPY';button.setAttribute('aria-label','Copy command')},1500);
      }catch(_){
        button.textContent='SELECT';
        button.setAttribute('aria-label','Clipboard unavailable; select the command manually');
      }
    });
  });
})();