const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
function visor(descripcion = 'Primera linea\n\nSegunda linea', centro = 'Chidhuapi') {
  let abierto = false;
  const react = {
    useState: () => [abierto, (value) => { abierto = value; }],
    createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
  };
  const filename = path.join(root, 'components/observacion-armado.tsx');
  const result = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.React, esModuleInterop: true },
  });
  assert.equal(result.diagnostics.filter((item) => item.category === ts.DiagnosticCategory.Error).length, 0);
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.require = (name) => {
    if (name === 'react') return react;
    if (name === '@expo/vector-icons') return { Ionicons: 'Ionicons' };
    if (name === 'react-native') return {
      View: 'View', Text: 'Text', Modal: 'Modal', ScrollView: 'ScrollView', Pressable: 'Pressable',
      StyleSheet: { create: (styles) => styles },
    };
    throw new Error(`El visor de solo lectura no debe importar servicios: ${name}`);
  };
  loaded._compile(result.outputText, filename);
  const render = () => loaded.exports.default({ descripcion, centro });
  return { render, abrir: () => {
    const boton = nodos(render()).find((node) => node.props.accessibilityLabel === 'Ver observacion del armado');
    boton.props.onPress();
    return render();
  } };
}

function nodos(tree) {
  if (!tree || typeof tree !== 'object') return [];
  return [tree, ...tree.props.children.flat(Infinity).flatMap(nodos)];
}
const texto = (tree) => {
  if (typeof tree === 'string') return tree;
  return tree?.props?.children?.flat(Infinity).map(texto).join('') || '';
};

test('la tarjeta muestra Ver sin desplegar toda la descripcion', () => {
  const tree = visor('Descripcion extensa').render();
  assert.ok(texto(tree).includes('Observacion'));
  assert.ok(texto(tree).includes('Ver'));
  assert.ok(!texto(tree).includes('Descripcion extensa'));
  assert.equal(nodos(tree).filter((node) => node.type === 'Modal').length, 0);
});

test('Ver abre la descripcion completa con saltos de linea y texto seleccionable', () => {
  const tree = visor('  Primera linea\n\nSegunda linea  ').abrir();
  const modal = nodos(tree).find((node) => node.type === 'Modal');
  assert.equal(modal.props.visible, true);
  assert.ok(texto(modal).includes('Chidhuapi'));
  assert.ok(texto(modal).includes('Solo lectura'));
  const descripcion = nodos(modal).find((node) => node.type === 'Text' && node.props.selectable);
  assert.equal(texto(descripcion), 'Primera linea\n\nSegunda linea');
  assert.ok(nodos(modal).some((node) => node.type === 'ScrollView'));
  assert.ok(!nodos(modal).some((node) => node.type === 'TextInput'));
  assert.ok(!/Guardar|Editar|Eliminar/.test(texto(modal)));
});

for (const forma of ['icono', 'boton', 'atras de Android']) {
  test(`cierra la observacion con ${forma} sin modificar el contenido`, () => {
    const pantalla = visor();
    const tree = pantalla.abrir();
    if (forma === 'atras de Android') nodos(tree).find((node) => node.type === 'Modal').props.onRequestClose();
    else {
      const boton = nodos(tree).find((node) => node.type === 'Pressable' && (forma === 'icono'
        ? node.props.accessibilityLabel === 'Cerrar observacion' : texto(node) === 'Cerrar'));
      boton.props.onPress();
    }
    assert.equal(nodos(pantalla.render()).filter((node) => node.type === 'Modal').length, 0);
    assert.ok(texto(pantalla.abrir()).includes('Primera linea\n\nSegunda linea'));
  });
}

for (const valor of ['', '   ', '\n\n']) {
  test(`no muestra un visor vacio para ${JSON.stringify(valor)}`, () => assert.equal(visor(valor).render(), null));
}

test('el modal limita su altura, permite desplazar el texto y mantiene el cierre fuera del scroll', () => {
  const tree = visor('Una observacion muy extensa.\n'.repeat(250)).abrir();
  const scroll = nodos(tree).find((node) => node.type === 'ScrollView');
  const dialogo = nodos(tree).find((node) => node.props.accessibilityViewIsModal);
  assert.equal(dialogo.props.style.maxHeight, '85%');
  assert.equal(scroll.props.style.flexShrink, 1);
  assert.ok(!nodos(scroll).some((node) => node.type === 'Pressable'));
  assert.ok(nodos(dialogo).some((node) => node.type === 'Pressable' && texto(node) === 'Cerrar'));
});

test('armados finalizados usan el visor y los demas conservan la observacion en linea', () => {
  const file = path.join(root, 'app/(tabs)/armado.tsx');
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let elemento;
  const visitar = (node) => {
    if (ts.isJsxSelfClosingElement(node) && node.tagName.getText(source) === 'ObservacionArmado') elemento = node;
    ts.forEachChild(node, visitar);
  };
  visitar(source);
  assert.ok(elemento);
  let condicional = elemento.parent;
  while (condicional && !ts.isConditionalExpression(condicional)) condicional = condicional.parent;
  assert.equal(condicional.condition.getText(source), 'esFinalizado');
  assert.ok(condicional.whenTrue.getText(source).includes('ObservacionArmado'));
  assert.ok(condicional.whenFalse.getText(source).includes('styles.metaObsText'));
  const props = elemento.attributes.properties;
  assert.equal(props.find((item) => item.name?.getText(source) === 'key').initializer.expression.getText(source), 'armadoId');
  assert.ok(props.find((item) => item.name?.getText(source) === 'descripcion').getText(source).includes('armadoActual?.observacion'));
});
