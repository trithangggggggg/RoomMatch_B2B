import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X, ArrowRight, LoaderCircle } from 'lucide-react';

type Props = {
  title: string;
  context?: string;
  children: ReactNode;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  submitLabel: string;
  busy?: boolean;
  disabled?: boolean;
  danger?: boolean;
  error?: string;
  size?: 'small' | 'standard' | 'wide';
};

export function FormDialog({ title, context, children, onClose, onSubmit, submitLabel, busy,
  disabled, danger, error, size = 'standard' }: Props) {
  const heading = useId();
  const dirty = useRef(false);
  const [discard, setDiscard] = useState(false);
  function close() {
    if (busy) return;
    if (discard) setDiscard(false);
    else if (dirty.current) setDiscard(true);
    else onClose();
  }
  return createPortal(
    <div className="modal-overlay trozi-dialog" onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget) close(); }}>
      <section className="modal-content" data-size={size} role="dialog" aria-modal="true" aria-labelledby={heading}>
        <div className="modal-header">
          <div>{context && <small>{context}</small>}<h3 id={heading}>{title}</h3></div>
          <button type="button" aria-label="Đóng" className="close-btn" disabled={busy} onClick={close}><X size={18}/></button>
        </div>
        <form noValidate onChange={() => { dirty.current = true; }} onSubmit={e => {
          e.preventDefault();
          e.stopPropagation();
          if (!busy && !disabled && !discard) onSubmit(e);
        }}>
          <div className="modal-body" hidden={discard}>{children}
            {error && <p className="field-error" role="alert">{error}</p>}
          </div>
          {discard && <div className="modal-body" role="alert">Bỏ nội dung đang nhập? Thay đổi chưa lưu sẽ bị mất.</div>}
          <div className="modal-footer">
            <button type="button" disabled={busy} className="btn btn-outline" onClick={close}>{discard ? 'Nhập tiếp' : danger ? 'Quay lại' : 'Hủy'}</button>
            {discard ? <button type="button" className="btn btn-danger" onClick={onClose}>Bỏ thay đổi</button> :
              <button type="submit" className={danger ? 'btn btn-danger' : 'btn btn-primary'} disabled={busy || disabled}>
                {busy ? <><LoaderCircle className="ui-spin" size={16}/> Đang gửi…</> : <>{submitLabel}<ArrowRight size={16}/></>}
              </button>}
          </div>
        </form>
      </section>
    </div>, document.body);
}
