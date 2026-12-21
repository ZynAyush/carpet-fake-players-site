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

  // Christmas mode: keep the toggle available, but start disabled on every page.
  const xmasCapSelector='[data-xmas-cap]';
  const xmasCapTargets='.VPFeature,.VPCard,.CFPHeroVisual,.cfp-skin-panel,.VPDoc .custom-block,.VPDoc pre,.VPDoc blockquote,.VPDoc table,.VPDoc .VPDocSection > h2,.VPDoc .VPDocSection > h3,.doc-guide-grid>a,.VPDocNav a,.VPDocFooter a';
  document.querySelectorAll(xmasCapTargets).forEach(el=>el.setAttribute('data-xmas-cap',''));
  document.querySelectorAll('.skin-head-logo').forEach(el=>el.setAttribute('data-xmas-hat',''));
  const xmasDecorations=window.XmasMode?window.XmasMode.init({
    force:true,persist:false,intensity:'heavy',snow:true,snowColor:'auto',lights:false,caps:xmasCapSelector,hat:'[data-xmas-hat]',avoid:'.VPNavBar,.VPNavScreen',toggle:false,respectReducedMotion:true
  }):null;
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
    if(!mobileNav||!hamburger)return;
    mobileNav.classList.remove("open");
    hamburger.setAttribute("aria-expanded","false");
  };
  const closeSidebar=()=>document.querySelector("[data-sidebar]")?.classList.remove("open");
  const closeSearch=()=>document.querySelector("[data-search]")?.classList.remove("open");
  hamburger?.addEventListener("click",()=>{
    const open=!mobileNav.classList.contains("open");
    closeFlyouts();
    mobileNav.classList.toggle("open",open);
    hamburger.setAttribute("aria-expanded",String(open));
  });
})();
