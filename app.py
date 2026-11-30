"""ATC classroom timer. Afteltimer and presentation state stay in the browser."""
import os

from dash import Dash, Input, Output, clientside_callback, dcc, html

app = Dash(__name__, title="ATC · Timer", update_title=None)
app.index_string = app.index_string.replace("<html>", '<html lang="nl">')
server = app.server


@server.get("/health")
def health():
    return {"status": "ok"}


def button(label, id, class_name="button secondary", **props):
    return html.Button(label, id=id, className=class_name, type="button", **props)


app.layout = html.Main(
    id="timer-app",
    children=[
        dcc.Store(id="controller-ready", storage_type="memory"),
        html.Header([
            html.Div([html.Img(
                src=app.get_asset_url("atc-logo.png"), 
                alt="Alberdingk Thijm College — gymnasium atheneum havo",
                className="school-logo",
                style={"width":"60px",
                        "height":"auto"}
                ), html.Span("Timer", className="app-name")], className="brand"),
            html.Div([
                button("Componenten", "components-toggle", **{"aria-expanded": "false", "aria-controls": "components-panel"}),
                button(html.Span(className="sound-icon", **{"aria-hidden": "true"}), "sound", "button secondary sound-button", title="Geluid uitschakelen", **{"aria-pressed": "true", "aria-label": "Geluid"}),
            ], className="utility-actions"),
        ], className="teacher-chrome topbar"),
        html.Section([
            html.Div([
                html.Div("15:00", id="timer-digits", role="timer", **{"aria-label": "Resterende tijd", "aria-live": "off"}),
            ], id="timer-component", className="board-component component-timer"),
            html.Section([html.Div([
                html.Div([
                    html.Div([
                        html.Label("Minuten", htmlFor="minutes"),
                        dcc.Input(id="minutes", type="number", min=0, max=99, step=1, value=15, inputMode="numeric"),
                    ], className="time-field"),
                    html.Span(":", className="input-separator", **{"aria-hidden": "true"}),
                    html.Div([
                        html.Label("Seconden", htmlFor="seconds"),
                        dcc.Input(id="seconds", type="number", min=0, max=59, step=1, value=0, inputMode="numeric"),
                    ], className="time-field"),
                ], className="duration-fields"),
                html.Div([button(f"{minutes} min", f"preset-{minutes}", "preset", **{"aria-pressed": str(minutes == 15).lower()}) for minutes in (1, 3, 5, 10, 15)], className="presets", role="group", **{"aria-label": "Snelle tijdkeuze"}),
                html.Div([
                    button("Start", "start-pause", "button primary"),
                    button("Opnieuw", "reset"),
                ], className="timer-actions"),
                html.P("", id="notice", role="status", **{"aria-live": "polite"}),
            ], className="controls-content")], id="time-controls", className="teacher-chrome controls board-component component-controls", **{"aria-label": "Tijdinstelling en timerbediening"}),
        ], id="component-board", className="timer-stage", **{"aria-label": "Presentatie met timer en opdrachten"}),
        html.Aside([
            html.Div([html.H2("Componenten", id="components-heading"), button("Klaar", "components-close")], className="panel-heading"),
            html.Div(id="component-catalog"),
            html.Div(id="component-list", role="group", **{"aria-label": "Selecteer een component"}),
            html.Div(id="component-inspector"),
        ], id="components-panel", hidden=True, **{"aria-labelledby": "components-heading"}),
    ],
)

clientside_callback(
    """function(id) { window.ATCTimer.mount(); return true; }""",
    Output("controller-ready", "data"), Input("timer-app", "id"),
)

if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=int(os.environ.get("PORT", "8050")),
        debug=True,
        dev_tools_hot_reload=True,
        dev_tools_ui=False,
    )
