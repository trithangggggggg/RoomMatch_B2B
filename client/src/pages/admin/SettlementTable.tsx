import { money } from '../../utils/money';
import { useState } from 'react';
import { TableSearch } from '../../components/common/TableControls';

export type FirstInvoice = {
  id:number; viewingRequestId?:number; contractId:number; roomName:string; tenantName:string; landlordName:string;
  totalAmount:number; viewingDepositCredit:number; platformCommissionRate:number;
  platformCommissionAmount:number; landlordPayoutAmount:number; status:string; payoutStatus:string;
  landlordBankName:string; landlordBankAccount:string; landlordBankAccountName:string;
};

const statuses:Record<string,string> = {
  UNPAID:'Chưa thanh toán', OVERDUE:'Quá hạn', PENDING_CONFIRM:'Khách báo đã chuyển',
  PENDING:'Chờ giải ngân', DISBURSED:'Đã giải ngân',
};
const state = (i:FirstInvoice)=>i.status==='PAID'?i.payoutStatus:i.status;

export function SettlementTable({items,busy,submit}:{
  items:FirstInvoice[];busy:boolean;submit:(url:string,message:string)=>Promise<boolean>;
}) {
  const [query,setQuery] = useState('');
  const [filter,setFilter] = useState('');
  const [selected,setSelected] = useState<number>();
  const payout = items.find(i=>i.id===selected && state(i)==='PENDING');
  const matches = items.filter(i=>(!filter || state(i)===filter) &&
    ['RMHD'+i.id,i.roomName,i.tenantName,i.landlordName].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return <section>
    <TableSearch query={query} onQuery={setQuery} placeholder="Mã RMHD, phòng, khách thuê, chủ trọ…"
      filter={filter} onFilter={setFilter} label="Tất cả trạng thái" options={statuses}/>
    <div className="table-container"><table className="portal-table">
      <thead><tr>{['Hóa đơn · Hợp đồng','Khách thuê','Chủ trọ','Khách đóng','Cọc gộp','Hoa hồng','Trả chủ trọ','Trạng thái','Đối soát'].map(label=><th key={label}>{label}</th>)}</tr></thead>
      <tbody>{matches.map(i=><tr key={i.id}>
        <td>RMHD{i.id} · #{i.contractId}<br/>{i.roomName}</td><td>{i.tenantName}</td><td>{i.landlordName}</td>
        <td>{money(i.totalAmount)}</td><td>{money(i.viewingDepositCredit)}</td>
        <td>{money(i.platformCommissionAmount)} ({Math.round(i.platformCommissionRate*100)}%)</td>
        <td><strong>{money(i.landlordPayoutAmount)}</strong></td>
        <td>{i.status==='PAID' && 'Đã thu · '}{statuses[state(i)]}</td>
        <td>{state(i)==='PENDING' ? <button className="btn btn-primary" disabled={busy} onClick={()=>setSelected(i.id)}>Giải ngân cho Chủ trọ</button>
          : i.status!=='PAID' && <button className="btn btn-outline" disabled={busy}
            onClick={()=>submit('/admin/invoices/'+i.id+'/confirm-platform-payment','Đã kiểm tra tài khoản Sàn nhận đủ '+money(i.totalAmount)+' cho RMHD'+i.id+'?')}>Xác nhận đã nhận tiền</button>}</td>
      </tr>)}</tbody>
    </table>{!matches.length && <p className="empty-state">Không có hóa đơn kỳ đầu phù hợp.</p>}</div>
    {payout && <div className="modal-overlay"><div role="dialog" aria-modal="true" aria-label="Giải ngân" className="modal-content">
      <div className="modal-header"><h3>Giải ngân RMHD{payout.id}</h3><button disabled={busy} className="btn btn-outline" onClick={()=>setSelected(undefined)}>Đóng</button></div>
      <div className="modal-body">
        <p>{payout.landlordName} · {payout.roomName}</p><strong>{money(payout.landlordPayoutAmount)}</strong>
        {payout.landlordBankName && payout.landlordBankAccount && payout.landlordBankAccountName ? <>
          <p>{payout.landlordBankName} · {payout.landlordBankAccount} · {payout.landlordBankAccountName}</p>
          <img width="300" style={{maxWidth:'100%'}} alt="VietQR giải ngân cho chủ trọ"
            src={'https://img.vietqr.io/image/'+encodeURIComponent(payout.landlordBankName.toLowerCase())+'-'+encodeURIComponent(payout.landlordBankAccount)+'-compact.png?'+
              new URLSearchParams({amount:String(payout.landlordPayoutAmount),addInfo:'GIAINGAN HD'+payout.id,accountName:payout.landlordBankAccountName})}/>
          <p>Kiểm tra người nhận trên ứng dụng ngân hàng. Chỉ xác nhận sau khi chuyển thành công.</p>
          <button className="btn btn-primary" disabled={busy} onClick={async()=>{
            if(await submit('/admin/invoices/'+payout.id+'/disburse-landlord','Đã chuyển '+money(payout.landlordPayoutAmount)+' cho '+payout.landlordBankAccountName+'?')) setSelected(undefined);
          }}>Xác nhận đã giải ngân</button>
        </> : <p>Chủ trọ chưa có đủ thông tin ngân hàng.</p>}
      </div>
    </div></div>}
  </section>;
}
