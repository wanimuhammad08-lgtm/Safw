import { Link } from "react-router-dom";
import { ArrowLeft, ChevronRight } from "lucide-react";
import "./tools.css";

export default function ToolPage({ title, eyebrow, actions, children, className="" }) {
  return <section className={"sf-tool "+className}>
    <div className="tool-header">
      <Link className="tool-icon" aria-label="Back to More" to="/more"><ArrowLeft size={19}/></Link>
      <div>{eyebrow && <p className="tool-label">{eyebrow}</p>}<h1>{title}</h1></div>
      {actions}
    </div>
    {children}
  </section>;
}

export function ToolLink({ to, icon: Icon, title, children }) {
  return <Link className="tool-link" to={to}>
    <Icon size={21}/><span className="flex-1">{title}{children && <small>{children}</small>}</span><ChevronRight size={17}/>
  </Link>;
}
