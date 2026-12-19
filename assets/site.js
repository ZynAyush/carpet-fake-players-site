(() => {
  const root=document.documentElement;
  const BASE="/carpet-fake-players-site/";
  const read=(k,d)=>{try{return localStorage.getItem(k)||d}catch(_){return d}};
  const write=(k,v)=>{try{localStorage.setItem(k,v)}catch(_){}};
  const setTheme=mode=>{
    const next=mode==="light"?"light":"dark";
    root.classList.toggle("light",next==="light");
    root.classList.toggle("dark",next==="dark");
    root.dataset.theme=next;
    write("cfp-theme",next);
    document.querySelectorAll("[data-theme-toggle]").forEach(b=>{
      b.setAttribute("aria-checked",String(next==="dark"));
      b.title=next==="dark"?"Switch to light theme":"Switch to dark theme";
      b.setAttribute("aria-label",b.title);
    });
  };
  setTheme(read("cfp-theme","dark"));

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
  document.querySelectorAll("[data-theme-toggle]").forEach(b=>b.addEventListener("click",()=>setTheme(root.classList.contains("dark")?"light":"dark")));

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

  const modeInputs=[...document.querySelectorAll("[name='layout-mode']")];
  const pageWidth=document.querySelector("#VPPageWidth");
  const contentWidth=document.querySelector("#VPContentWidth");
  const pageOutput=document.querySelector("#VPPageWidthValue");
  const contentOutput=document.querySelector("#VPContentWidthValue");
  const layoutModes={expand:"expand",sidebar:"sidebar",adjustable:"adjustable",original:"original"};
  const applyLayout=()=>{
    const selected=modeInputs.find(x=>x.checked)?.value||"original";
    root.dataset.layout=selected;
    const page=Number(pageWidth?.value||100),content=Number(contentWidth?.value||80);
    root.style.setProperty("--vp-page-max",selected==="original"?"1089px":selected==="sidebar"?"100%":(page/100*100)+"%");
    root.style.setProperty("--vp-content-width",selected==="expand"?"min(688px,100%)":(content/100*100)+"%");
    if(selected==="original"){
      root.style.setProperty("--vp-page-max","1089px");
      root.style.setProperty("--vp-content-width","688px");
    }
    if(pageOutput)pageOutput.textContent=page+"%";
    if(contentOutput)contentOutput.textContent=content+"%";
    write("cfp-layout",selected);
  };
  const savedLayout=read("cfp-layout","original");
  modeInputs.forEach(i=>{i.checked=i.value===savedLayout;i.addEventListener("change",applyLayout)});
  [pageWidth,contentWidth].forEach(i=>i?.addEventListener("input",()=>{const adjustable=modeInputs.find(x=>x.value==="adjustable");if(adjustable)adjustable.checked=true;applyLayout()}));
  applyLayout();

  document.querySelectorAll("[data-copy]").forEach(button=>button.addEventListener("click",async()=>{
    const text=button.getAttribute("data-copy")||"";
    try{await navigator.clipboard.writeText(text);button.textContent="Copied"}catch(_){button.textContent="Copy failed"}
    setTimeout(()=>button.textContent="Copy",1200);
  }));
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
})();