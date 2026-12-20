import { useEffect, useState } from 'react';
import { ImagePlus } from 'lucide-react';


const imageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const videoTypes = ['video/mp4', 'video/webm'];

function Preview({ file }: { file: File }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const preview = URL.createObjectURL(file);
    setUrl(preview);
    return () => URL.revokeObjectURL(preview);
  }, [file]);
  if (!url) return null;
  return file.type.startsWith('video/')
    ? <video src={url} controls preload="metadata" aria-label={file.name} />
    : <img src={url} alt={file.name} />;
}

export function RoomMediaPicker({ files, onChange, disabled, slots = 10 }: {
  files: File[]; onChange: (files: File[]) => void; disabled: boolean; slots?: number;
}) {
  const [error, setError] = useState('');
  return (
    <div className="room-media-picker">
      <label className="room-upload-target"><ImagePlus size={19}/> Chọn ảnh và video
        <span>{files.length}/{slots}</span>
        <input type="file" multiple accept={[...imageTypes, ...videoTypes].join(',')} disabled={disabled}
          onChange={event => {
            const added = Array.from(event.target.files || []);
            event.target.value = '';
            if (files.length + added.length > slots) {
              setError(`Phòng này còn chỗ cho ${slots} tệp. Hãy chọn ít tệp hơn.`);
              return;
            }
            for (const file of added) {
              const video = videoTypes.includes(file.type);
              const limit = video ? 50 : 10;
              if ((!video && !imageTypes.includes(file.type)) || !file.size || file.size > limit * 1024 * 1024) {
                setError(`Tệp “${file.name}” không hợp lệ. Chọn ảnh JPEG, PNG, WebP, GIF tối đa 10 MB hoặc video MP4, WebM tối đa 50 MB, không để tệp trống.`);
                return;
              }
            }
            setError('');
            onChange([...files, ...added]);
          }} />
      </label>
      <small>Tối đa 10 tệp mỗi phòng. Ảnh JPG, PNG, WebP, GIF đến 10 MB. Video MP4, WebM đến 50 MB mỗi tệp.</small>
      {error && <p role="alert">{error}</p>}
      <div className="room-media-previews">{files.map((file, index) => (
        <div key={`${file.name}-${file.lastModified}-${index}`}>
          <Preview file={file} />
          <button type="button" disabled={disabled} aria-label={`Bỏ ${file.name}`}
            onClick={() => { setError(''); onChange(files.filter((_, i) => i !== index)); }}>Bỏ tệp</button>
        </div>
      ))}</div>
    </div>
  );
}
