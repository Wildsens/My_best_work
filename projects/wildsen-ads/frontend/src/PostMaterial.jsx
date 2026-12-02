import { useEffect, useRef, useState } from "react";
import { MAX_POST_PHOTO_BYTES, POST_PHOTO_TYPES, telegramPostLink } from "./post.mjs";
import { ExternalLink, Field, Form } from "./ui.jsx";

function Photo({ file, loadPhoto, order }) {
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    let url;
    const photo = file ? Promise.resolve(file) : loadPhoto(order, controller.signal);
    photo.then(blob => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setPreview({ url });
    }).catch(() => {
      if (!controller.signal.aborted) setPreview({ error: "Фото не загрузилось." });
    });
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, loadPhoto, order]);

  if (preview?.error) return <p className="muted">{preview.error}</p>;
  return preview?.url ? <img className="material-photo" src={preview.url} alt="Фото рекламного поста" /> : null;
}

export function MaterialDetails({ order, material, loadPhoto }) {
  const telegram = telegramPostLink(material.materialUrl);
  return (
    <>
      {material.material && <p className="material">{material.material}</p>}
      {material.hasPhoto && (loadPhoto
        ? <Photo order={order} loadPhoto={loadPhoto} />
        : <img className="material-photo" src={"/api/web/orders/" + order.id + "/material-photo"} alt="Фото рекламного поста" loading="lazy" />)}
      {material.materialUrl && <ExternalLink href={telegram ?? material.materialUrl}>
        {telegram ? "Открыть исходный пост в Telegram" : "Рекламный материал"}
      </ExternalLink>}
      {material.comment && <div className="stack">
        <h4 className="material-note-title">Комментарий продавцу</h4>
        <p className="material">{material.comment}</p>
      </div>}
    </>
  );
}

export function MaterialForm({ order, material, mini, loadPhoto, onSubmit, children }) {
  const telegram = telegramPostLink(material.materialUrl);
  const initialSource = !material.materialUrl ? "compose" : telegram && !material.material ? "telegram" : "link";
  const [source, setSource] = useState(initialSource);
  const [link, setLink] = useState(telegram ?? "");
  const [file, setFile] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const photoInput = useRef(null);
  const selectedPost = source === "telegram" && telegramPostLink(link);
  const showPhoto = source === "compose" && (file || (material.hasPhoto && !removePhoto));
  const sources = [["compose", "Создать пост"], ["telegram", "Пост из Telegram"]];
  if (!mini || initialSource === "link") sources.push(["link", "Ссылка на материал"]);

  function selectPhoto(event) {
    const input = event.target;
    const selected = input.files[0];
    input.setCustomValidity("");
    if (selected?.size > MAX_POST_PHOTO_BYTES) input.setCustomValidity("Выберите фото размером до 5 МБ.");
    else if (selected?.type && !POST_PHOTO_TYPES.split(",").includes(selected.type)) {
      input.setCustomValidity("Выберите фото JPG, PNG или WebP.");
    }
    if (!input.reportValidity()) {
      setFile(null);
      return;
    }
    setFile(selected ?? null);
    if (selected) setRemovePhoto(false);
  }

  return (
    <Form className="card stack" submitLabel={order.amount === "0" ? "Отправить заказ" : mini ? "Создать счёт" : "Оплатить"} saveLabel={mini ? "Сохранить пост" : undefined}
      onAction={(fields, intent) => onSubmit(order, {
        ...fields, photo: source === "compose" ? file : null, removePhoto: removePhoto ? "1" : "",
      }, intent)}>
      {children}
      <fieldset className="material-choice">
        <legend>Как добавить пост</legend>
        <div className="actions">
          {sources.map(([value, label]) => (
            <label key={value}>
              <input type="radio" name="source" value={value} checked={source === value} onChange={() => setSource(value)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Описание поста" hidden={source === "telegram"}>
        <textarea name="material" rows={5} maxLength={5000} defaultValue={material.material ?? ""} disabled={source === "telegram"} />
      </Field>
      <div className="stack" hidden={source !== "compose"}>
        <Field label="Фото · JPG, PNG или WebP, до 5 МБ">
          <input ref={photoInput} type="file" accept={POST_PHOTO_TYPES} onChange={selectPhoto} disabled={source !== "compose"} />
        </Field>
        {showPhoto && <>
          <Photo key={file ? file.name + file.lastModified : "stored"} file={file} order={order} loadPhoto={loadPhoto} />
          <button type="button" onClick={() => {
            photoInput.current.value = "";
            photoInput.current.setCustomValidity("");
            setFile(null);
            setRemovePhoto(true);
          }}>Убрать фото</button>
        </>}
      </div>
      <div className="stack" hidden={source !== "telegram"}>
        <Field label="Ссылка на пост из вашего канала">
          <input name="materialUrl" inputMode="url" autoCapitalize="none" spellCheck={false} maxLength={350}
            placeholder="https://t.me/channel/123" value={link} onChange={event => setLink(event.target.value)}
            required={source === "telegram"} disabled={source !== "telegram"} />
        </Field>
        {selectedPost && <div className="stack">
          <ExternalLink href={selectedPost}>Открыть выбранный пост в Telegram</ExternalLink>
          {selectedPost.startsWith("https://t.me/c/") && <p className="muted">Для закрытого канала продавцу понадобится доступ к посту.</p>}
        </div>}
      </div>
      <Field label="HTTPS-ссылка на материал" hidden={source !== "link"}>
        <input name="materialUrl" type="url" maxLength={2000} placeholder="https://…" defaultValue={material.materialUrl ?? ""}
          required={source === "link"} disabled={source !== "link"} />
      </Field>
      <Field label="Желаемая дата размещения (необязательно)">
        <input name="date" type="date" defaultValue={material.date ?? ""} />
      </Field>
      <Field label="Комментарий продавцу (необязательно)">
        <textarea name="comment" rows={3} maxLength={1000} defaultValue={material.comment ?? ""} />
      </Field>
    </Form>
  );
}
