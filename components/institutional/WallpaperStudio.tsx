"use client";

import { useEffect, useRef, useState } from "react";
import { coverCrop, phoneFormats, wallpaperLayout, type PhoneFormat, type ReminderPosition, type WallpaperMode } from "@/lib/lockscreens/wallpaperLayout";

const prompts = [
  { label: "Bank impersonation", deLabel: "Bank-Identitätsbetrug", hook: "A code from your bank?", action: "Never share it. Call the number on your card.", deHook: "Ein Code von deiner Bank?", deAction: "Nicht weitergeben. Ruf die Nummer auf deiner Karte an." },
  { label: "Invoice fraud", deLabel: "Rechnungsbetrug", hook: "New bank details. Same supplier?", action: "Confirm through a known number.", deHook: "Neue Kontodaten. Gleicher Lieferant?", deAction: "Über die bekannte Nummer bestätigen lassen." },
  { label: "Voice cloning", deLabel: "KI-Stimmen", hook: "A familiar voice asking for money?", action: "Hang up and call them back.", deHook: "Eine vertraute Stimme braucht Geld?", deAction: "Auflegen und selbst zurückrufen." },
  { label: "Delivery trap", deLabel: "Paketbetrug", hook: "A parcel needs a tiny payment?", action: "Open the official app yourself.", deHook: "Ein Paket braucht eine kleine Zahlung?", deAction: "Öffne die offizielle App selbst." },
  { label: "School login", deLabel: "Schul-Login", hook: "Your school account will be suspended?", action: "Open the real school portal yourself.", deHook: "Dein Schul-Account wird gesperrt?", deAction: "Öffne das echte Schulportal selbst." },
  { label: "QR phishing", deLabel: "QR-Code-Betrug", hook: "Scan now to pay?", action: "Check the destination before you log in.", deHook: "Jetzt scannen und bezahlen?", deAction: "Prüfe die Zieladresse vor dem Login." },
];

function writeWrapped(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, lineHeight: number) {
  const words = text.split(/\s+/).filter(Boolean); let line = ""; let offset = y;
  for (const word of words) {
    const next = line ? line + " " + word : word;
    if (line && ctx.measureText(next).width > max) { ctx.fillText(line, x, offset); offset += lineHeight; line = word; }
    else line = next;
  }
  if (line) { ctx.fillText(line, x, offset); offset += lineHeight; }
  return offset;
}

const sampleArt = "/brand/lockscreen-mascot-source.png";
const samplePhoto = "/hero/konfydence-hero-mother-daughter.jpg";
const translate = (de: boolean, en: string, deutsch: string) => de ? deutsch : en;

export function WallpaperStudio({ de = false, currentReminder }: { de?: boolean; currentReminder?: { hook: string; action: string } }) {
  const [mode, setMode] = useState<WallpaperMode>("artwork");
  const [format, setFormat] = useState<PhoneFormat>("iphone");
  const [position, setPosition] = useState<ReminderPosition>("middle");
  const [prompt, setPrompt] = useState(0);
  const [photo, setPhoto] = useState("");
  const [previewNotifications, setPreviewNotifications] = useState(false);
  const [error, setError] = useState("");
  const [rendered, setRendered] = useState<{mode:WallpaperMode;format:PhoneFormat;position:ReminderPosition;prompt:number;photo:string;currentReminder?:{hook:string;action:string}} | null>(null);
  const ready=!!rendered && rendered.mode===mode && rendered.format===format && rendered.position===position && rendered.prompt===prompt && rendered.photo===photo && rendered.currentReminder===currentReminder;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const uploadSequence = useRef(0);
  const {width, height, panel} = wallpaperLayout(format, position);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const draw = () => {
      if (cancelled) return;
      const W = width, H = height;
      ctx.fillStyle = mode === "artwork" ? "#e1eadb" : "#152d2b";
      ctx.fillRect(0,0,W,H);
      if (img.complete && img.naturalWidth > 0) {
        if (mode === "photo") {
          const crop = coverCrop(img.naturalWidth, img.naturalHeight,W,H);
          ctx.drawImage(img,crop.x,crop.y,crop.width,crop.height);
          const top = ctx.createLinearGradient(0,0,0,H*.30);
          top.addColorStop(0,"rgba(0,0,0,.38)"); top.addColorStop(1,"rgba(0,0,0,0)");
          ctx.fillStyle = top; ctx.fillRect(0,0,W,H*.30);
        } else {
          // Preserve the approved mascot verbatim from the approved sample.
          // Make space for the OS date/clock instead of stretching old art.
          const r = W*.10;
          const centerY = H*(position === "middle" ? .32 : .46);
          ctx.save(); ctx.beginPath();ctx.arc(W/2,centerY,r,0,Math.PI*2);ctx.clip();
          ctx.drawImage(img,313,262,454,454,W/2-r,centerY-r,r*2,r*2);ctx.restore();
        }
      }
      ctx.fillStyle = mode === "photo" ? "rgba(13,24,27,.86)" : "#244b41";
      ctx.beginPath();ctx.roundRect(panel.x,panel.y,panel.width,panel.height,36);ctx.fill();
      const message = currentReminder ? {hook:currentReminder.hook, action:currentReminder.action, deHook:currentReminder.hook, deAction:currentReminder.action} : prompts[prompt];const padding=45;const max=panel.width-2*padding;
      ctx.textBaseline = "top";ctx.fillStyle="#ffffff";ctx.font="600 40px Arial, sans-serif";
      const hook = (de?message.deHook:message.hook).replace(/\s*\/\s*/g," ");
      const action = (de?message.deAction:message.action);
      function countLines(text:string, font:string) {
        ctx!.font=font;
        let line="", lines=1;
        for(const word of text.split(/\s+/)){const next=line?line+" "+word:word;if(line&&ctx!.measureText(next).width>max){lines++;line=word;}else line=next;}return lines;
      }
      let hookSize=44, actionSize=35;
      while(countLines(hook,`600 ${hookSize}px Arial`)*(hookSize+8)+countLines(action,`400 ${actionSize}px Arial`)*(actionSize+7) > panel.height-84 && hookSize>24){hookSize-=2;actionSize-=1;}
      ctx.font=`600 ${hookSize}px Arial, sans-serif`;
      let y=writeWrapped(ctx,hook,panel.x+padding,panel.y+24,max,hookSize+8);
      ctx.fillStyle="#e4eee8";ctx.font=`400 ${actionSize}px Arial, sans-serif`;
      y=writeWrapped(ctx,action,panel.x+padding,y+10,max,actionSize+7);
      ctx.fillStyle="#d6e4d9";ctx.font="500 23px Arial, sans-serif";
      ctx.fillText("konfydence.com", panel.x+padding, Math.min(y+10,panel.y+panel.height-29));
      setRendered({mode,format,position,prompt,photo,currentReminder});setError("");
    };
    img.onload=draw; img.onerror=()=>{if (!cancelled) {setError(translate(de,"The image could not be opened. Try another JPEG, PNG or WebP.","Das Bild konnte nicht geöffnet werden. Versuche JPEG, PNG oder WebP."));setRendered(null);}};
    img.src=mode==="photo"?(photo||samplePhoto):sampleArt;
    return ()=>{cancelled=true;};
  },[mode,format,position,prompt,photo,width,height,panel.x,panel.y,panel.width,panel.height,de,currentReminder]);

  function choosePhoto(file: File | undefined) {
    if(!file)return;
    const sequence=++uploadSequence.current;
    setError("");
    if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>20*1024*1024){setError(translate(de,"Choose a JPEG, PNG or WebP up to 20 MB.","Wähle JPEG, PNG oder WebP bis 20 MB."));return;}
    const reader=new FileReader();
    reader.onload=()=>{if(sequence===uploadSequence.current && typeof reader.result==="string"){setPhoto(reader.result);setMode("photo");}};
    reader.onerror=()=>{if(sequence===uploadSequence.current)setError(translate(de,"Could not read the photo.","Das Foto konnte nicht gelesen werden."));};reader.readAsDataURL(file);
  }

  function save() {
    if(!ready||!canvasRef.current)return;
    const a=document.createElement("a");a.download=`konfydence-${mode}-${format}.png`;a.href=canvasRef.current.toDataURL("image/png");a.click();
  }

  return <div className="ki-studio">
    <div className="ki-studio-controls">
      <fieldset>
        <legend>{translate(de,"1. Choose your wallpaper","1. Wähle dein Hintergrundbild")}</legend>
        <div className="ki-segment">
          <button aria-pressed={mode==="photo"} onClick={()=>{if(mode!=="photo"||position!=="lower"){setMode("photo");setPosition("lower");}}}>{translate(de,"Keep your photo","Dein eigenes Foto")}</button>
          <button aria-pressed={mode==="artwork"} onClick={()=>{if(mode!=="artwork"||position!=="middle"){setMode("artwork");setPosition("middle");}}}>{translate(de,"Konfydence artwork","Konfydence-Motiv")}</button>
        </div>
      </fieldset>
      {mode==="photo" && <div>
        <label htmlFor="ki-photo">{translate(de,"Choose your own photo (optional)","Eigenes Foto wählen (optional)")}</label>
        <input id="ki-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>choosePhoto(e.target.files?.[0])}/>
        <p className="ki-small">{translate(de,"Your photo stays in this browser. Nothing is uploaded or stored on our servers.","Dein Foto bleibt in diesem Browser. Es wird nicht hochgeladen oder auf unseren Servern gespeichert.")}</p>
        {photo && <button className="ki-text-button" onClick={()=>{uploadSequence.current++;setPhoto("");}}>{translate(de,"Remove photo","Foto entfernen")}</button>}
      </div>}
      {!currentReminder && <><label htmlFor="ki-prompt">{translate(de,"2. Choose a reminder","2. Wähle einen Hinweis")}</label>
      <select id="ki-prompt" value={prompt} onChange={e=>{setPrompt(Number(e.target.value));}}>{prompts.map((p,i)=><option key={p.label} value={i}>{de?p.deLabel:p.label}</option>)}</select></>}
      <label htmlFor="ki-format">{translate(de,"3. Choose a screen format","3. Wähle ein Bildschirmformat")}</label>
      <select id="ki-format" value={format} onChange={e=>{setFormat(e.target.value as PhoneFormat);}}>{Object.entries(phoneFormats).map(([key,f])=><option value={key} key={key}>{f.label} ({f.width} × {f.height})</option>)}</select>
      <label htmlFor="ki-position">{translate(de,"4. Position the reminder","4. Positioniere den Hinweis")}</label>
      <select id="ki-position" value={position} onChange={e=>{setPosition(e.target.value as ReminderPosition);}}><option value="middle">{translate(de,"Middle · room for notifications","Mitte · Platz für Mitteilungen")}</option><option value="lower">{translate(de,"Lower · more photo visible","Unten · mehr vom Foto sichtbar")}</option></select>
      <label className="ki-check"><input type="checkbox" checked={previewNotifications} onChange={e=>setPreviewNotifications(e.target.checked)}/>{translate(de,"Show example notifications","Beispiel-Mitteilungen anzeigen")}</label>
      <button className="k-button ki-download" disabled={!ready} onClick={save}>{currentReminder ? translate(de,"Download your current reminder","Aktuellen Hinweis herunterladen") : translate(de,"Download your sample","Beispiel herunterladen")}</button>
      {error && <p role="alert">{error}</p>}
      <p className="ki-small">{translate(de,"Save the PNG and set it as your lockscreen in your device settings. Preview is illustrative; adjust position or crop before applying. System notifications can cover any wallpaper.","Speichere die PNG-Datei und stelle sie in den Geräteeinstellungen als Sperrbildschirm ein. Die Vorschau ist beispielhaft: Position und Ausschnitt ggf. anpassen. Systemmitteilungen können jedes Hintergrundbild überdecken.")}</p>
    </div>
    <div className="ki-studio-visual">
      <div className={`ki-preview-phone ${mode==="photo"?"is-photo":""}`} style={{aspectRatio:`${width}/${height}`}}>
        <canvas ref={canvasRef} width={width} height={height} aria-label={translate(de,"Generated wallpaper preview","Vorschau des Hintergrundbilds")}/>
        <div className="ki-preview-clock" aria-hidden="true"><small>{translate(de,"Sunday, October 17","Sonntag, 17. Oktober")}</small><strong>9:41</strong></div>
        {previewNotifications && <div className="ki-preview-notifications" aria-hidden="true"><span>{translate(de,"Example notification","Beispiel-Mitteilung")}</span><span>{translate(de,"Another notification","Weitere Mitteilung")}</span></div>}
        <div className="ki-preview-controls" aria-hidden="true"><b>◉</b><b>◉</b></div>
      </div>
      <p className="ki-small">{translate(de,"Illustrative OS preview. Clock, notifications and controls are not part of the downloaded PNG.","Beispiel-Systemvorschau. Uhrzeit, Mitteilungen und Bedienelemente sind nicht Teil des Downloads.")}</p>
    </div>
  </div>;
}
