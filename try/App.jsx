import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "@silk-hq/components/unlayered-styles.css";
import { Sheet, Scroll } from "@silk-hq/components";
import "./studio.css";

/* Crisp 1.5px SVG Icons (zero emojis) */
const IconChev = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 3.5L10.5 8L6 12.5" />
  </svg>
);
const IconBack = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10.5 3.5L6 8L10.5 12.5" />
  </svg>
);
const IconZoom = () => (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.5 10.5L14 14" />
  </svg>
);
const IconCompare = () => (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 4L2 8L5 12M11 4L14 8L11 12M8 2V14" />
  </svg>
);
const IconCheck = () => (
  <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3.5 8.5L6.5 11.5L12.5 4.5" />
  </svg>
);
const IconExt = () => (
  <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 3H13V10M13 3L5 11" />
  </svg>
);

const imgCache = new Map();
function loadImage(src) {
  if (!src) return Promise.resolve(null);
  if (imgCache.has(src)) return imgCache.get(src);
  const p = new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
  imgCache.set(src, p);
  return p;
}

function resolveTpl(tpl, light, values) {
  if (!tpl) return null;
  return tpl
    .replace(/\{light\}/g, light)
    .replace(/\{([a-zA-Z0-9_]+)\}/g, (_, k) => values[k] ?? "");
}

function matchesWhen(when, values) {
  if (!when) return true;
  return Object.entries(when).every(([k, v]) => values[k] === v);
}

function shortZoneLabel(title) {
  const map = {
    "Countertop & Hardware": "Counter",
    "Stove, Hood & Cooktop": "Cooking",
    "Sink, Trash & Dishwasher": "Sink",
    "Fridge Wall": "Fridge",
    "Pantry Door & Wall": "Pantry",
    "Side Counter": "Side",
  };
  return map[title] || title.split(" ")[0];
}

function App() {
  const [map,setMap]=useState(true);
  const [saved,save]=useState(()=>{try{return JSON.parse(sessionStorage.getItem("kitchen-pin"))}catch{return null}});
  useEffect(()=>{try{sessionStorage.setItem("kitchen-pin",JSON.stringify(saved))}catch{}},[saved]);
  const [trail,remember]=useState([]);
  const [crop,setCrop]=useState(false);
  const [overview,setOverview]=useState(false);
  const [sectionReset,reset]=useState(0);

  const [catalog, setCatalog] = useState(null);
  const [view, setView] = useState("v1");
  const [light, setLight] = useState("morning");
  const [roomState, setRoomState] = useState("tidy");
  const [compare, setCompare] = useState(false);
  const [swipePct, setSwipePct] = useState(48);
  const [openSection, setOpenSection] = useState("countertop");
  const [insideView, setInsideView] = useState(null);
  const [originView, setOriginView] = useState("v1");
  const [values, setValues] = useState({});
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetReachedTop, setSheetReachedTop] = useState(false);

  const canvasRef = useRef(null);
  const canvasWrapRef = useRef(null);
  const draggingRef = useRef(false);
  const renderSeqRef = useRef(0);

  // Load catalog + validated URL hash restore
  useEffect(() => {
    Promise.resolve(require("../catalog.json"))
      .then((cat) => {
        let initView = cat.defaults.view || "v1";
        let initLight = cat.defaults.light || "morning";
        let initRoom = cat.defaults.roomState || "tidy";
        let initCompare = Boolean(cat.defaults.compare);
        let initSec = cat.defaults.section || "countertop";
        let initIv = cat.defaults.insideView || null;
        const initVals = { ...(cat.defaults.values || {}) };

        try {
          if (location.hash && location.hash.length > 2) {
            const d = JSON.parse(decodeURIComponent(location.hash.slice(1)));
            const validViews = new Set((cat.views || []).map((v) => v.id));
            const validSecs = new Set((cat.sections || []).map((s) => s.id));
            setMap(d.map!==false);setCrop(!!d.crop);if(validViews.has(d.originView))setOriginView(d.originView);
            if (d.v && validViews.has(d.v)) initView = d.v;
            if (d.l === "morning" || d.l === "night") initLight = d.l;
            if (d.r === "tidy" || d.r === "messy") initRoom = d.r;
            if (typeof d.c !== "undefined") initCompare = Boolean(d.c);
            if (d.s === null || validSecs.has(d.s)) initSec = d.s;
            if (d.iv === null || (d.iv && cat.insideViews[d.iv])) initIv = d.iv;
            if (d.val && typeof d.val === "object") {
              Object.keys(cat.defaults.values || {}).forEach((k) => {
                if (k in d.val) initVals[k] = d.val[k];
              });
            }
          }
        } catch (_) {}

        setCatalog(cat);
        setView(initView);
        setLight(initLight);
        setRoomState(initRoom);
        setCompare(initCompare);
        setOpenSection(initSec);
        setInsideView(initIv);
        setValues(initVals);
        if (cat.title) document.title = cat.title;
      });
  }, []);

  // Persist URL hash
  useEffect(() => {
    if (!catalog) return;
    try {
      const compact = { crop,map,originView, v: view, l: light, r: roomState, c: compare ? 1 : 0, s: openSection, iv: insideView, val: values };
      history.replaceState(null, "", location.href.split("#")[0]+"#" + encodeURIComponent(JSON.stringify(compact)));
    } catch (_) {}
  }, [catalog, view, light, roomState, compare, openSection, insideView, values,crop,map,originView]);

  const frame = useMemo(() => {
    if (!catalog) return null;
    if (insideView && catalog.insideViews[insideView]) {
      const iv = catalog.insideViews[insideView];
      const match = (iv.variants || []).find((v) => matchesWhen(v.when, values)) || iv.variants[0];
      const layers = [resolveTpl(match.src, light, values)];
      (iv.layers || []).forEach((l) => {
        if (matchesWhen(l.when, values)) layers.push(resolveTpl(l.src, light, values));
      });
      return {
        w: iv.w, h: iv.h, layers, hotspots: [], isZoom: true, isInside: true,
        label: iv.label, returnView: originView || iv.returnView || "v1",
        todaySrc: null, hasMessy: false, supportsLight: false,
      };
    }
    const v = (catalog.views || []).find((x) => x.id === view) || catalog.views[0];
    let baseSrc = resolveTpl(v.baseTemplate, light, values);
    if (!baseSrc && v.baseRules) {
      const rule = v.baseRules.find((r) => (r.when ? matchesWhen(r.when, values) : r.default));
      baseSrc = rule ? resolveTpl(rule.src, light, values) : null;
    }
    const layers = [baseSrc];
    (v.layers || []).forEach((l) => {
      if (matchesWhen(l.when, values)) layers.push(resolveTpl(l.src, light, values));
    });
    if (roomState === "messy" && v.messyTemplate) {
      layers.push(resolveTpl(v.messyTemplate, light, values));
    }
    return {
      w: v.w, h: v.h, layers, hotspots: v.hotspots || [],
      isZoom: !v.primary, isInside: false, label: v.label,
      returnView: v.parentView || "v1", todaySrc: v.todaySrc || null,
      hasMessy: Boolean(v.messyTemplate), supportsLight: true,
    };
  }, [catalog, view, light, roomState, insideView, originView, values]);

  // Draw stacked layers on canvas
  useEffect(() => {
    if (!frame || !canvasRef.current) return;
    const seq = ++renderSeqRef.current;
    Promise.all(frame.layers.map(loadImage)).then((imgs) => {
      if (seq !== renderSeqRef.current || !canvasRef.current) return;
      const c = canvasRef.current;
      if (c.width !== frame.w || c.height !== frame.h) {
        c.width = frame.w;
        c.height = frame.h;
      }
      const ctx = c.getContext("2d");
      ctx.clearRect(0, 0, frame.w, frame.h);
      imgs.forEach((im) => {
        if (im) ctx.drawImage(im, 0, 0, frame.w, frame.h);
      });
    });
  }, [frame]);

  // Escape key handling
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape" || !frame) return;
      if (frame.todaySrc && compare) setCompare(false);
      else if (frame.isZoom) {
        setInsideView(null);
        setView(frame.returnView || "v1");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [frame, compare]);

  // Swipe drag handlers
  const updateSwipeFromClientX = (cx) => {
    if (!canvasWrapRef.current) return;
    const rect = canvasWrapRef.current.getBoundingClientRect();
    const pct = ((cx - rect.left) / rect.width) * 100;
    setSwipePct(Math.max(4, Math.min(96, pct)));
  };

  useEffect(() => {
    const onMove = (e) => { if (draggingRef.current) updateSwipeFromClientX(e.clientX); };
    const onUp = () => { draggingRef.current = false; };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  if (!catalog || !frame) return null;

  const primaryViews = (catalog.views || []).filter((v) => v.primary);
  const names={countertop:"Finishes",cooking:"Cooking",sink:"Sink",fridge:"Coffee & storage",pantry:"Pantry",side:"Side counter"};
  const sections=catalog.sections.map(s=>({...s,title:names[s.id]||s.title,controls:s.controls.map(c=>({...c,label:({mainPreview:"Open in the room",fridgeBot:"Below coffee",fridgeShelves:"Above coffee",fridgeFinish:"Back panel",lightRings:"Ceiling trim",counterEnd:"Counter ends",impulse:"Below cooktop"})[c.key]||c.label}))}));
  const cook=sections.find(s=>s.id==="cooking"), sink=sections.find(s=>s.id==="sink");
  cook.zooms=[...cook.zooms,...sink.zooms.filter(z=>z.insideView==="narrow")];
  sink.zooms=sink.zooms.filter(z=>z.insideView!=="narrow");
  sink.controls.sort((a,b)=>["potRack","sinkSize",undefined,"dw","dishCab"].indexOf(a.key)-["potRack","sinkSize",undefined,"dw","dishCab"].indexOf(b.key));
  const sizes=sink.controls.find(c=>c.key==="sinkSize");
  sizes.options=sizes.options.map(o=>o.value==="21"?o:{...o,label:o.value+'″ Workstation',detail:o.value==="26"?"Concept only. Cabinet fit and reach still need checking.":"Ruvati workstation. Confirm fit before ordering."});
  const activeSecObj=sections.find(s=>s.id===openSection)||sections[0];
  const cameras=[["v1","Full kitchen","countertop"],["main","Main counter","cooking"],["v5","Side counter","side"],["v3","Fridge","fridge"]];
  const camera=view==="v1"&&crop?"main":view;
  const changeCamera=(id,sec)=>{
    setInsideView(null);setCrop(id==="main");setView(id==="main"?"v1":id);
    setOpenSection(sec);setOverview(false);reset(n=>n+1);
  };
  const narrow=()=>matchMedia("(max-width:899px)").matches;
  function pick(id){
    const sec=sections.find(s=>s.id===id);
    let target=sec.viewId;
    if(id==="countertop"&&["v5","v1"].includes(view))target=camera;
    if(["sink","cooking"].includes(id)&&view==="v1")target=camera;
    if(id==="sink"&&view==="v2")target="v2";if(id==="pantry"&&view==="v4")target="v4";
    changeCamera(target,id);if(narrow())setSheetOpen(true);
  }
  function checkpoint(){remember(t=>[...t.slice(-30),{values,view,crop,insideView,openSection,originView}])}
  function restore(x){setValues(x.values);setView(x.view);setCrop(x.crop);setInsideView(x.insideView);setOpenSection(x.openSection);setOriginView(x.originView)}
  function follow(key){
    if(insideView)return;
    if(["hardware","lightRings"].includes(key)&&view==="v5")setView("v1");
    if(["mainPreview","cubby","hood","impulse"].includes(key))setView("v1");
    if(key==="lightRings")setCrop(false);
  }
  const parentObj = (catalog.views || []).find((v) => v.id === frame.returnView);
  const showSwipe = Boolean(frame.todaySrc && compare);

  const handleOptionClick = (ctrl, opt) => {
    checkpoint();follow(ctrl.key);
    setValues((prev) => {
      const next = { ...prev, [ctrl.key]: opt.value };
      // Changing Under Cooktop configuration automatically shows the new closed unit in Main Kitchen
      if(ctrl.key==="cubby")next.cubbyInside="closed";
      if (ctrl.key === "impulse" && prev.mainPreview === "cooktop") {
        next.mainPreview = "closed";
      }
      return next;
    });
    const vo = ctrl.key==="potRack" && !insideView ? "" : opt.viewOverride || ctrl.viewOverride || "";
    const ai = opt.autoInside || ctrl.autoInside || "";
    if (opt.exitInside) {
      setInsideView(null);
      if (vo) setView(vo);
      else if (activeSecObj && activeSecObj.viewId) {
        const curV = (catalog.views || []).find((x) => x.id === view);
        if (curV && !curV.primary) setView(activeSecObj.viewId);
      }
    } else if (ai) {
      if (!insideView) setOriginView(view);
      setInsideView(ai);
    } else if (vo) {
      setInsideView(null);
      setView(vo);
    } else if (insideView) {
      // Only stay inside an insideView if this control actually changes a variant of that insideView!
      const ivObj = catalog.insideViews[insideView];
      const ivUsesKey = (ivObj?.variants || []).some((v) => v.when && ctrl.key in v.when) ||
        (ivObj?.layers || []).some((l) => l.when && ctrl.key in l.when);
      // Special case: fridgeCoffee only distinguishes wine vs drawers, so return to v3 for drawers2/drawers3/drawer1 or upper/lining changes
      const fridgeDrawersNoop = insideView === "fridgeCoffee" && ctrl.key === "fridgeBot" && opt.value !== "wine" && values.fridgeBot !== "wine";
      if (!ivUsesKey || fridgeDrawersNoop) {
        setInsideView(null);
        if (activeSecObj && activeSecObj.viewId) setView(activeSecObj.viewId);
      }
    }
  };

  const handleToggleClick = (ctrl, item) => {
    checkpoint();
    if(item.key==="windowPlants"&&!insideView)ctrl={...ctrl,viewOverride:null};
    setValues((prev) => ({ ...prev, [item.key]: !prev[item.key] }));
    if (insideView) {
      setInsideView(null);
    }
    if (ctrl.viewOverride) {
      setView(ctrl.viewOverride);
    } else if (activeSecObj && activeSecObj.viewId && insideView) {
      setView(activeSecObj.viewId);
    }
  };

  const handleZoomChip = (sec, z) => {
    if (z.insideView) {
      if (insideView === z.insideView) {
        setInsideView(null);
      } else {
        if (!insideView) setOriginView(view);
        setInsideView(z.insideView);
      }
    } else if (z.viewId) {
      setInsideView(null);
      setView(view === z.viewId ? (sec.viewId || "v1") : z.viewId);
    }
  };

  const selectSection = (secId, openMobileSheet = false) => {
    const sec = catalog.sections.find((s) => s.id === secId);
    if (!sec) return;
    setOpenSection(secId);
    setInsideView(null);
    if (sec.viewId) setView(sec.viewId);
    if (openMobileSheet) setSheetOpen(true);
  };

  const getSectionSummary = (sec) => {
    const parts = [];
    (sec.controls || []).forEach((c) => {
      if (c.type === "toggles") {
        const activeItems = (c.items || []).filter((it) => values[it.key] && !(it.disabledWhen && matchesWhen(it.disabledWhen, values)));
        if (activeItems.length) parts.push(activeItems.map((it) => it.label).join(", "));
        return;
      }
      const opt = (c.options || []).find((o) => o.value === values[c.key]);
      if (opt) {
        parts.push(opt.label);
        if (opt.subControls) {
          opt.subControls.forEach((sc) => {
            const subOpt = (sc.options || []).find((so) => so.value === values[sc.key]);
            if (subOpt && subOpt.value !== "closed") parts.push(subOpt.label);
          });
        }
      }
    });
    return parts.join(" · ");
  };

  const renderControl = (ctrl, idx) => {
    if (ctrl.type === "toggles") {
      return (
        <div className="ctrl" key={ctrl.label + idx}>
          <div className="ctrl-label">{ctrl.label}</div>
          <div className="opt-list">
            {(ctrl.items || []).map((it) => {
              const dis = Boolean(it.disabledWhen && matchesWhen(it.disabledWhen, values));
              const on = !dis && Boolean(values[it.key]);
              return (
                <div
                  key={it.key}
                  className={`toggle-row ${on ? "active" : ""} ${dis ? "disabled" : ""}`}
                  role="checkbox"
                  aria-checked={on}
                  aria-disabled={dis}
                  onClick={() => !dis && handleToggleClick(ctrl, it)}
                >
                  <span className="opt-left">
                    <span className="chk">{on ? <IconCheck /> : null}</span>
                    <span className="lbl">{it.label}</span>
                  </span>
                  {dis && it.disabledNote ? (
                    <span className="dis-note">{it.disabledNote}</span>
                  ) : it.url ? (
                    <a className="ext-link" href={it.url} target="_blank" rel="noopener noreferrer" title="View product" onClick={(e) => e.stopPropagation()}>
                      <IconExt />
                    </a>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    const activeVal = values[ctrl.key];
    const activeOpt = (ctrl.options || []).find((o) => o.value === activeVal);
    const gridCls = ctrl.type === "grid2" || (ctrl.options || []).length >= 3 ? "opt-grid2" : "opt-list";

    return (
      <div className="ctrl" key={ctrl.key + idx}>
        <div className="ctrl-label">{ctrl.label}</div>
        <div className={gridCls}>
          {(ctrl.options || []).map((opt) => {
            const dis = Boolean(opt.disabledWhen && matchesWhen(opt.disabledWhen, values));
            const isAct = !dis && activeVal === opt.value;
            return (
              <React.Fragment key={opt.value}>
                <button
                  type="button"
                  disabled={dis}
                  className={`opt-btn ${isAct ? "active" : ""} ${dis ? "disabled" : ""}`}
                  onClick={() => !dis && handleOptionClick(ctrl, opt)}
                >
                  <span className="opt-left">
                    {opt.swatch ? <span className="swatch" style={{ background: opt.swatch }} /> : null}
                    <span className="lbl">{opt.label}</span>
                  </span>
                  {dis && opt.disabledNote ? (
                    <span className="dis-note">{opt.disabledNote}</span>
                  ) : opt.url ? (
                    <a className="ext-link" href={opt.url} target="_blank" rel="noopener noreferrer" title="View product" onClick={(e) => e.stopPropagation()}>
                      <IconExt />
                    </a>
                  ) : null}
                </button>
                {isAct && opt.subControls && opt.subControls.length > 0 ? (
                  <div className="sub-nest">{opt.subControls.map(renderControl)}</div>
                ) : null}
              </React.Fragment>
            );
          })}
        </div>
        {activeOpt && activeOpt.detail ? (
          <div className="active-detail">
            {activeOpt.detail}
            {activeOpt.url ? (
              <a href={activeOpt.url} target="_blank" rel="noopener noreferrer">
                Spec
              </a>
            ) : null}
          </div>
        ) : null}
      </div>
    );
  };

  const row=(s)=> <button key={s.id} className={"row "+(openSection===s.id&&!overview?"chosen":"")} onClick={()=>pick(s.id)}><strong>{s.title}</strong><span>{getSectionSummary(s)}</span><IconChev/></button>;
  const renderSectionBody=(sec)=><div key={sec.id+sectionReset} className="body">
    {sec.controls.map((c,i)=><React.Fragment key={i}>{renderControl(c.type==="toggles"?{...c,label:c.label+" · select any"}:c,i)}
    {sec.zooms?.filter(z=>({impulse:"impulse",narrow:"mainPreview",dw:"dw",dishCab:"dishCab",potRackFpv:"potRack",fridgeCoffee:"fridgeBot"})[z.insideView]===c.key&&c.key||z.viewId==="v2"&&c.key==="sinkSize"||z.viewId==="v4"&&c.key==="pantryWall").map(z=><button className="zoom-chip" key={z.label} onClick={()=>handleZoomChip(sec,z)}><IconZoom/>{z.insideView==="potRackFpv"?"Look up at rack":z.insideView==="narrow"?"Inside trash cabinet":z.label}</button>)}
    </React.Fragment>)}
  </div>;
  const tabs=<div className="tabs">{sections.map(s=><button key={s.id} className={openSection===s.id?"on":""} onClick={()=>pick(s.id)}>{s.title}</button>)}</div>;
  const pins={v1:[["side",16,45],["cooking",41,39],["sink",60,27],["countertop",81,69]],v5:[["side",55,31],["countertop",38,55]],v3:[["pantry",20,54],["fridge",77,44]],v2:[["sink",48,12]],v4:[["pantry",42,47]]};
  const cropped=crop&&view==="v1"&&!insideView;
  const nav=<nav>{cameras.map(([id,label,sec])=><button key={id} className={camera===id&&!insideView?"on":""} onClick={()=>changeCamera(id,sec)}>{label}</button>)}</nav>;
  const tools=<div className="tools"><div className="tabs"><button className={!map?"on":""} onClick={()=>{setMap(false);setOverview(false)}}>List</button><button className={map?"on":""} onClick={()=>{setMap(true);setOverview(false);setCompare(false)}}>On photo</button></div>
    <button disabled={!trail.length} onClick={()=>{restore(trail.at(-1));remember(trail.slice(0,-1))}}>↶ Undo</button>
    <button onClick={()=>save({values,view,crop,insideView,openSection,originView})}>{saved?"Update pin":"Pin design"}</button>
    {saved&&<button onClick={()=>{checkpoint();restore(saved)}}>Recall</button>}</div>;
  return (<div className={`studio-app ${sheetOpen?"sheet-open":""}`}>
    <aside className="desktop-sidebar">
      <header><small>AZUL NIWAS</small><h1>Kitchen</h1></header>
      {tools}
      <button className="summary" onClick={()=>setOverview(!overview)}>{overview?"‹ Back to choices":"All selections"}<IconChev/></button>
      {overview?<div className="scroll">{sections.map(row)}</div>:<>
      {!map&&tabs}
      <div className="scroll" key={openSection+sectionReset}><h2>{activeSecObj.title}</h2>{renderSectionBody(activeSecObj)}</div></>}
    </aside>
    <main className="stage">
      {nav}
        <div className="global-bar">
          {frame.isZoom&&<button className="back-pill" onClick={()=>{setInsideView(null);setView(frame.returnView)}}><IconBack/>Back</button>}
          {frame.supportsLight ? (
            <div className="glass-seg" role="group" aria-label="Lighting">
              <button type="button" className={light === "morning" ? "active" : ""} onClick={() => setLight("morning")}>Morning</button>
              <button type="button" className={light === "night" ? "active" : ""} onClick={() => setLight("night")}>Night</button>
            </div>
          ) : null}

          {frame.hasMessy ? (
            <div className="glass-seg" role="group" aria-label="Room state">
              <button type="button" className={roomState === "tidy" ? "active" : ""} onClick={() => setRoomState("tidy")}>Tidy</button>
              <button type="button" className={roomState === "messy" ? "active" : ""} onClick={() => setRoomState("messy")}>Messy</button>
            </div>
          ) : null}

          {frame.todaySrc ? (
            <button type="button" className={`compare-btn ${compare ? "active" : ""}`} onClick={() => setCompare((c) => !c)}>
              <IconCompare />
              <span>Compare</span>
            </button>
          ) : null}
        </div>

        <div className="photo"><div className="canvas-wrap" style={{aspectRatio:frame.w/frame.h,width:"min(100cqw, "+100*frame.w/frame.h+"cqh)"}} ref={canvasWrapRef}>
          <canvas ref={canvasRef} className={cropped?"crop":""}/>
          {map&&!showSwipe&&!insideView&&!sheetOpen&&pins[view]?.map(([id,x,y])=>{
            if(cropped){x=(x-34)*1.7;y=(y-17)*1.7}
            if(x<5||x>95||y>96)return null;
            return <button key={id} className={"pin "+(openSection===id?"on":"")} style={{left:x+"%",top:y+"%"}} onClick={()=>pick(id)}>{names[id]}</button>
          })}
          {showSwipe ? (
            <div className="swipe-overlay">
              <div className="swipe-today-clip" style={{ clipPath: `inset(0 ${100 - swipePct}% 0 0)` }}>
                <img className={cropped?"crop":""} src={frame.todaySrc} alt="Today" />
              </div>
              <div
                className="swipe-line"
                style={{ left: `${swipePct}%` }}
                onPointerDown={(e) => {
                  draggingRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateSwipeFromClientX(e.clientX);
                }}
              >
                <div className="swipe-knob"><IconCompare /></div>
              </div>
              <span className="swipe-badge left">Today</span>
              <span className="swipe-badge right">Design</span>
            </div>
          ) : null}
        </div>
        </div>
        <footer>{frame.isZoom?frame.label:cropped?"Main counter · cropped view":""}</footer>
        <div className="phone">{tools}{map?<><div className="phone-label">In this view</div>{sections.filter(s=>pins[view]?.some(([id])=>id===s.id&&(!cropped||id!=="side"))).map(row)}</>:sections.map(row)}</div>
      </main>
      {/* MOBILE REAL SILK DETENTED BOTTOM SHEET (@silk-hq/components) */}
      <Sheet.Root
        license="non-commercial"
        presented={sheetOpen}
        onPresentedChange={(open) => {
          setSheetOpen(open);
          if (!open) setSheetReachedTop(false);
        }}
      >
        <Sheet.Portal>
          <Sheet.View
            className="ks-sheet-view"
            contentPlacement="bottom"
            detents={!sheetReachedTop ? "48dvh" : undefined}
            swipeOvershoot={false}
            nativeEdgeSwipePrevention={true}
            onTravelStatusChange={(status) => {
              if (status === "idleOutside") setSheetReachedTop(false);
            }}
            onTravelRangeChange={(range) => {
              if (range.start === 2) setSheetReachedTop(true);
            }}
          >
            <Sheet.Backdrop className="ks-sheet-backdrop" />
            <Sheet.Content className="ks-sheet-content">
              <div className="ks-handle-row">
                <Sheet.Handle className="ks-handle" action={sheetReachedTop ? "dismiss" : "step"} />
              </div>
              <div className="ks-sheet-header">
                <Sheet.Title className="ks-sheet-title">{activeSecObj ? activeSecObj.title : "Options"}</Sheet.Title>
                <button type="button" className="ks-sheet-close" onClick={() => setSheetOpen(false)}>Done</button>
              </div>
              <div className="ks-sheet-tabs">
                {sections.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    className={`ks-tab ${openSection === sec.id ? "active" : ""}`}
                    onClick={() => pick(sec.id)}
                  >
                    {sec.title}
                  </button>
                ))}
              </div>
              <Scroll.Root asChild>
                <Scroll.View
                  key={openSection} className="ks-scroll-view"
                  scrollGestureTrap={{ yEnd: true }}
                  scrollGesture={sheetReachedTop ? "auto" : false}
                  safeArea="layout-viewport"
                >
                  <Scroll.Content className="ks-scroll-content">
                    {activeSecObj ? renderSectionBody(activeSecObj) : null}
                  </Scroll.Content>
                </Scroll.View>
              </Scroll.Root>
            </Sheet.Content>
          </Sheet.View>
        </Sheet.Portal>
      </Sheet.Root>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
