(() => {
  const root=document.documentElement;
  const BASE="/carpet-fake-players-site/";
  const read=(k,d)=>{try{return localStorage.getItem(k)||d}catch(_){return d}};
  const write=(k,v)=>{try{localStorage.setItem(k,v)}catch(_){}};
  const themeNames={dark:"Dark",light:"Light",oled:"OLED"};
  const nextTheme={dark:"light",light:"oled",oled:"dark"};
  const themeIcons={dark:"◐",light:"☀",oled:"◉"};
  const setTheme=mode=>{
    const next=Object.hasOwn(themeNames,mode)?mode:"dark";
    root.classList.toggle("light",next==="light");
    root.classList.toggle("dark",next==="dark");
    root.classList.toggle("oled",next==="oled");
    root.dataset.theme=next;
    write("cfp-theme",next);
    document.querySelectorAll("[data-theme-toggle]").forEach(b=>{
      const following=nextTheme[next];
      b.title=`Switch to ${themeNames[following]} mode`;
      b.setAttribute("aria-label",`Current appearance: ${themeNames[next]}. ${b.title}`);
      b.setAttribute("aria-pressed",String(next!=="dark"));
      const icon=b.querySelector("[data-theme-icon]");
      if(icon)icon.textContent=themeIcons[next];
      const label=b.querySelector(".theme-mode-label");
      if(label)label.textContent=`Appearance: ${themeNames[next]}`;
    });
  };
  setTheme(read("cfp-theme","dark"));

  // Render the verified ZynAyush skin as a still, front-facing Minecraft player.
  const initSkinViewer=()=>{
    const canvas=document.querySelector("#cfpSkinCanvas");
    if(!canvas||!window.skinview3d?.SkinViewer)return;
    const preview=canvas.closest(".bot-preview");
    if(!preview)return;
    try{
      const viewer=new window.skinview3d.SkinViewer({
        canvas,
        width:128,
        height:220,
        skin:BASE+"assets/zynayush-skin.png",
        model:"default",
        zoom:0.86
      });
      viewer.autoRotate=false;
      viewer.animation=null;
      if(viewer.controls){
        viewer.controls.enableRotate=false;
        viewer.controls.enableZoom=false;
        viewer.controls.enablePan=false;
      }
      const fitViewer=()=>{
        const tag=preview.querySelector(".bot-name-tag");
        const availableWidth=Math.max(88,preview.clientWidth-18);
        const availableHeight=Math.max(110,preview.clientHeight-(tag?.offsetHeight||18)-10);
        viewer.width=Math.round(availableWidth);
        viewer.height=Math.round(availableHeight);
      };
      if("ResizeObserver"in window){
        const observer=new ResizeObserver(fitViewer);
        observer.observe(preview);
      }else{
        window.addEventListener("resize",fitViewer,{passive:true});
      }
      fitViewer();
    }catch(error){
      preview.classList.add("skin-viewer-error");
      console.error("Could not initialize the CFP skin preview:",error);
    }
  };
  initSkinViewer();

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
  document.querySelectorAll("[data-theme-toggle]").forEach(b=>b.addEventListener("click",()=>setTheme(nextTheme[root.dataset.theme||"dark"])));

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
      }catch(_){if(feedback)feedback.textContent="SELECT COMMAND TO COPY";}
    });
  });
})();