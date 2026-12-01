import { useStore } from '../core/store';
/** Abre (o trae al frente) la ventana de ayuda, opcionalmente en un tema */
export function openHelp(topic?: string, pane?: string) { const h = useStore.getState().helpWin; useStore.setState({ helpWin: { topic, pane, n: (h?.n ?? 0) + 1 } }); }
