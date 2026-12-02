import { useEffect, useRef, useState } from 'react';
import { Download, Maximize2, X } from 'lucide-react';
import { downloadPaymentArtwork } from '@/lib/storefront/payment-ui';

export function PaymentArtwork({url,label}:{url:string;label:string}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [failed,setFailed]=useState(false);
  const [downloading,setDownloading]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{setFailed(false);setError('');return ()=>{if(dialog.current?.open)dialog.current.close();};},[url]);
  const download=async()=>{
    if(downloading)return;
    setDownloading(true);setError('');
    try{await downloadPaymentArtwork(url,label);}
    catch{setError('No se pudo descargar. Amplía la imagen y utiliza la opción de guardar de tu navegador.');}
    finally{setDownloading(false);}
  };
  return <div className="b3-ci-focus-pay-art">
    {failed?<p role="alert">No se pudo cargar la imagen oficial. No realices una transferencia sin verificar los datos.</p>:<>
      <button type="button" onClick={()=>dialog.current?.showModal()} aria-label={'Ampliar QR oficial de '+label}>
        <img src={url} alt={'QR y datos oficiales de '+label} onError={()=>setFailed(true)}/>
      </button>
      <div className="b3-ci-pay-actions">
        <button type="button" onClick={()=>dialog.current?.showModal()}><Maximize2 size={17}/> Ampliar QR</button>
        <button type="button" disabled={downloading} onClick={()=>void download()}><Download size={17}/> {downloading?'Descargando…':'Descargar QR'}</button>
      </div>
      <p>Comprueba que el destinatario sea Pollos B3 antes de pagar. Regresa y adjunta el comprobante.</p>
    </>}
    {error&&<p role="alert">{error}</p>}
    <dialog ref={dialog} className="b3-pay-qr-dialog" aria-label={'QR oficial de '+label}>
      <header><strong>QR oficial · {label}</strong><button type="button" aria-label="Cerrar QR" onClick={()=>dialog.current?.close()}><X size={21}/></button></header>
      <img src={url} alt={'QR oficial ampliado de '+label}/>
      <footer><button type="button" disabled={downloading} onClick={()=>void download()}><Download size={17}/> {downloading?'Descargando…':'Descargar QR'}</button>
      {error&&<p role="alert">{error}</p>}</footer>
    </dialog>
  </div>;
}
