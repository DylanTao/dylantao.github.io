// Reuse the archived desktop probe and capture just the first wet tick and a short moving pour.
const fs = require("node:fs");
const source = fs.readFileSync("artwork/concepts/looks/2026-12-25-coffee-light/probe.cjs", "utf8").replaceAll("\r", "");
const prologue = source.slice(0, source.indexOf('    await shot("rest"'));
const code =
  prologue
    .replaceAll("70b197adc:", "14c93de86:")
    .replace("window.flow = [];", "window.flow = [];window.spillInit=window.uploadInit=0;")
    .replace(
      "      // Collect the CPU",
      `
      code=code.replace("spill = createSpill({","const setupStart=performance.now();spill = createSpill({")
      .replace("written = coverage = null;","window.spillInit=performance.now()-setupStart;written = coverage = null;")
      .replace("      uploadSpill();","      const uploadStart=performance.now();uploadSpill();window.uploadInit=performance.now()-uploadStart;");
      // Collect the CPU`
    )
    .replace("spillMesh.scale.x*spillMesh.scale.y", "spillMesh.scale.x*spillMesh.scale.y,window.spillInit,window.uploadInit") +
  `
    await mug.hover();
    await page.waitForTimeout(500);
    await mug.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(()=>window.flow.length>=12,null,{timeout:5000});
    await shot("pour",300,165);
    const times=await page.evaluate(()=>window.flow);
    console.log(label,times.length,times[0]);
    fs.writeFileSync(folder+"/"+label+".csv","physics_ms,submission_ms,area_fraction,layout_ms,upload_ms\\n"+times.map(row=>row.map(v=>v.toFixed(4)).join(",")).join("\\n")+"\\n");
    if(errors.length)throw Error(errors.join("\\n"));
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});`;
new Function("require", "process", code)(require, process);
