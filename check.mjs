const result=document.querySelector("#result");
const base="https://pstthfgrkoklqstyftnx.supabase.co";
document.querySelector("#run").onclick=async()=>{
 result.textContent="";
 try {
  if(location.origin!=="https://cwl-planer-test.github.io")throw Error("Falsche Adresse");
  const token=JSON.parse(localStorage.getItem("cwl-staging-auth-v1")||"null")?.access_token;
  if(!token)throw Error("Keine Sitzung. Bitte anmelden.");
  const call=async(path,body)=>{
   const response=await fetch(base+path,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(10000),
    headers:{apikey:"sb_publishable_n8kITw3GOi6cCeOA_jQPDg_0bZa0Eok",Authorization:"Bearer "+token,"Content-Type":"application/json"},
    method:body?"POST":"GET",body:body&&JSON.stringify(body)});
   return [response.status,await response.json()];
  };
  const [status,user]=await call("/auth/v1/user");
  const role=new Map([["owner","owner"],["vize","editor"],["beobachter","viewer"],["owner-b","owner"]]).get(user.email?.split("@")[0]);
  if(status!==200||!role)throw Error("Sitzung ungültig. Neu anmelden.");
  const b=user.email.startsWith("owner-b@");
  const id=n=>"00000000-0000-4000-8000-00000000000"+n;
  const verify=(ok,label)=>{
   if(!ok)throw Error(label);
   result.textContent+="OK · "+label+"\n";
  };
  const [code,profiles]=await call("/rest/v1/cwl_cloud_profiles?select=clan_id");
  verify(code===200&&profiles.length===1&&profiles[0].clan_id===id(b?2:1),"Nur eigenes Clanprofil");
  const [rc,rows]=await call("/rest/v1/cwl_clan_memberships?select=role&user_id=eq."+encodeURIComponent(user.id));
  verify(rc===200&&rows.length===1&&rows[0].role===role,"Mitgliedschaft "+role);
  for(const n of [1,2]){
   const allowed=n===(b?2:1)&&role!=="viewer";
   const [http,data]=await call("/rest/v1/rpc/cwl_clashperk_batch",{p_clan:id(n),p_revision:null,
    p_payload:{clanTag:n===1?"#000002":"#000008",wars:[],attacks:[],missed:[],facts:[{kind:"season",scope:"2024-01-01/2024-02-01",subject:"#QGL",data:{games:0}}]}});
   verify(allowed?http===200&&!!data.revision:http===403&&data.code==="42501",
     "Importvorschau Clan "+n+" · "+(allowed?"erlaubt":"gesperrt"));
  }
 }catch(e){result.textContent+="Prüfung gestoppt · "+e.message;}
};
