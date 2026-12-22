# Génère la voix (Piper, voix française) + les temps des sous-titres pour chaque épisode.
# Usage: python3 build_voice.py <dossier_modele> <dossier_sortie>
import json,subprocess,sys,os,wave
model,out=sys.argv[1],sys.argv[2];os.makedirs(out,exist_ok=True)
S=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'narration.json')))
MIN=62.0
def dur(p):
    w=wave.open(p);return w.getnframes()/w.getframerate()
for ep,sents in S.items():
    ws=[]
    for i,s in enumerate(sents):
        p=f'{out}/e{ep}_{i:02d}.wav'
        subprocess.run(['python3','-m','piper','-m',f'{model}/fr_FR-siwis-medium.onnx','-f',p],input=s.encode(),check=True,stderr=subprocess.DEVNULL)
        ws.append((p,dur(p)))
    lead,tail=1.0,3.0;gap=0.45;total=lead+tail+sum(d for _,d in ws)+gap*(len(ws)-1)
    if total<MIN: gap+=(MIN-total)/(len(ws)-1);total=MIN
    t=lead;subs=[];lst=[]
    sr=wave.open(ws[0][0]).getframerate()
    import struct
    # fabrique le fichier narration : silences + phrases
    pcm=bytearray(b'\x00\x00'*int(lead*sr))
    for (p,d),s in zip(ws,sents):
        w=wave.open(p);pcm+=w.readframes(w.getnframes());subs.append([round(t,2),round(t+d,2),s]);t+=d
        pcm+=b'\x00\x00'*int(gap*sr);t+=gap
    pcm+=b'\x00\x00'*max(0,int((total*sr*2-len(pcm))//2))
    o=wave.open(f'{out}/narration_{ep}.wav','wb');o.setnchannels(1);o.setsampwidth(2);o.setframerate(sr);o.writeframes(bytes(pcm));o.close()
    json.dump({'dur':round(total,2),'subs':subs},open(f'{out}/timing_{ep}.json','w'),ensure_ascii=False)
    print(ep,round(total,1),'s')
