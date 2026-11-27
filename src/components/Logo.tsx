/** YangPang 로고. 어두운 바탕은 variant="yp-logo--dark" */
export function Logo({ variant = "" }: { variant?: string }) {
  return (
    <span className={`yp-logo ${variant}`} aria-hidden="true">
      <span className="yp-yang">
        <i>Y</i>
        <i>a</i>
        <i>n</i>
        <i>g</i>
      </span>
      <span className="yp-pang">
        <i>P</i>
        <i>a</i>
        <i>n</i>
        <i>g</i>
      </span>
    </span>
  );
}
