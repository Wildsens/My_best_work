export default function AdsCover({ screens }) {
  return (
    <div className="ads-cover" aria-hidden="true">
      {screens.map(({ image }) => <img key={image} src={image} alt="" loading="lazy" />)}
    </div>
  );
}
