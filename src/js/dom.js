export const $ = (id) => document.getElementById(id);
/** Tao phan tu; chu nguoi dung nhap luon di qua textContent. */
export function el(tag, props = {}, ...children) {
  const { style, dataset, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  if (style) for (const [name, value] of Object.entries(style)) node.style.setProperty(name, value);
  if (dataset) Object.assign(node.dataset, dataset);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
export const text = (tag, content, className = '') => el(tag, { textContent: content, className });
