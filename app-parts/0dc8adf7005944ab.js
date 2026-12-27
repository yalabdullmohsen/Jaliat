"dEqGXGc":function(){const t=document.getElementById("au-p");if(!t)return;const e=document.activeElement?.id==="au-q"?document.activeElement.selectionStart:-1,n=["au-g","au-b"].filter(s=>document.getElementById(s)?.open);t.outerHTML=auPanel();for(const s of n){const a=document.getElementById(s);a&&(a.open=!0)}if(e>=0){const s=document.getElementById("au-q");s?.focus(),s?.setSelectionRange(e,e)}},
"o0yJ8LX":t=>{const e=t.target.closest("[data-au]")?.dataset.au;e==="web"&&auRun(!0),e==="setup"&&auSetup(),e==="off"&&auUnlink();const n=t.target.closest("[data-auback]");n&&auBack(n.dataset.auback)},
"maS1zPf":t=>{if(t.target.id!=="au-q")return;AU.q=t.target.value;const e=document.getElementById("au-gl");e&&(e.innerHTML=auHits())},
"1PAfQeh":()=>{AU._l=0,auPaint(),AU.L.some(e=>!e.proved)&&auWatch(80)},
"6Bl489x":e=>{AU._l=0,AU.err="تعذّرت قراءة التسجيلات",logErr("add457",e),auPaint()},
"mlogdAb":async()=>{if(auMine()){if(AU.h=await odxGet("audio"),AU.at=await odxGet("audio-at")||"",AU.h){const{data:t}=await sb.rpc("rec_audio_state");AU.dev=t}AU.h&&!AU.dev?.linked&&Date.now()-new Date(AU.at||0)>12*36e5&&auRun(!1)}},
"Aqo72Mj":e=>{e==="SIGNED_OUT"&&showLogin(S.me?"انتهت الجلسة، سجّل الدخول من جديد":"")}
});
