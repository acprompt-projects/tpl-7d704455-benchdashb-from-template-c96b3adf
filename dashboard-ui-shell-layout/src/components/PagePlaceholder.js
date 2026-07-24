export default function PagePlaceholder({ title, description }) {
  return (
    <section className="page-placeholder">
      <h2 className="page-placeholder__title">{title}</h2>
      <p className="page-placeholder__desc">{description}</p>
      <div className="page-placeholder__box">
        Content will be loaded here.
      </div>
    </section>
  );
}