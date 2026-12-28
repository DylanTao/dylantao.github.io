// Add a reversible control to the in-memory light table using the same insertion point as the lounge.
const fs = require("node:fs");
const path = require("node:path");
const folder = process.env.OUT;
const hook = "function setLighting(next, force = false) {";
const marker = "if (solar && p >> 3 === loungeRegion)";
const edits = [
  {
    find: hook,
    replace: `let studyTest=[];
   globalThis.changeStudyTable=(table,reference) => {
     if(disposed||!transport) throw Error('No static light field');
     studyTest=table;
     setLighting(lighting,true);
     return {sun:lighting.sun,version:coefficientTexture.version};
   };
   ${hook}`,
  },
  {
    find: marker,
    replace: `for(const {idx,values} of studyTest) if((p>>3)===idx) for(let k=0;k<12;k++) coefficients[k]+=values[(p%8)*12+k];
      ${marker}`,
  },
];
fs.writeFileSync(
  path.join(folder, "changes.json"),
  JSON.stringify(edits.map((e) => ({ file: "assets/js/home-scene/static-light-field.mjs", ...e })))
);
const actions = [{ fullscreen: true }, { wait: 1250 }, { room: "study" }, { wait: 2200 }];
for (const minute of [855, 975, 1260]) {
  actions.push({ minute }, { wait: 1300 });
  for (const [name, idx] of [
    ["base", -1],
    ["zero", 0],
    ["seven", 1],
    ["repeat", -1],
  ]) {
    actions.push({ study: { name, idx, minute } }, { wait: 330 }, { shot: minute + "-" + name });
  }
}
fs.writeFileSync(path.join(folder, "inspection.json"), JSON.stringify(actions));
const patch = `
      if (a.study) {
        const {name,idx,minute}=a.study;
        const reference=JSON.parse(fs.readFileSync(path.join(process.env.OUT,"tables.json"))).find(t=>t.minute===minute && t.date===opt.clock.slice(0,10));
        const table=idx<0?[]:reference.deltas.map(({idx:region,values})=>({idx:region,values:values[idx]}));
        const proof=await scene.evaluate((el,{table})=>{
          const ev=el.getSceneEvidence(),res=window.changeStudyTable(table);
          el.labScene.requestFrame();
          return {res,f:ev.frames,active:ev.daylight.minute,room:ev.currentRoom};
        },{table});
        await page.waitForFunction(f=>{
          const e=document.querySelector("[data-home-desk-scene]");
          e.labScene.requestFrame();return e.getSceneEvidence().frames>=f+3;
        },proof.f,{timeout:15000});
        console.log("PROOF",minute,name,JSON.stringify(proof));
        if (minute!==proof.active || proof.room!=="study") throw Error("Wrong conditions");
      } else if (a.room) {`;
const original = fs.readFileSync("bin/lab_scene.cjs", "utf8");
if (!original.includes("if (a.room) {")) throw Error("lab entry changed");
fs.writeFileSync(path.join(folder, "compare.cjs"), original.replace("if (a.room) {", patch));
