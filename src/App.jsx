import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabaseClient';
import './index.css';
import LoginScreen from './LoginScreen';
import ListaPreciosInsumos from './Components/ListaPreciosInsumos';
import Recetas from './Components/Recetas';
import PrecioFinal from './Components/PrecioFinal';
import Presupuestos from './Components/Presupuestos';
import Clientes from './Components/Clientes';
import Facturacion from './Components/Facturacion';
import BarraInferior from './Components/BarraInferior';
import logoDulceMargen from './assets/logo-dulce-margen.jpg';

function mapRecetaFromDb(row) {
  return {
    id: row.id,
    producto: row.producto,
    insumoId: row.insumo_id,
    cantidad: row.cantidad,
  };
}

function mapRecetaToDb(item) {
  return {
    ...(item.id !== undefined && { id: item.id }),
    producto: item.producto,
    insumo_id: Number(item.insumoId ?? item.insumo_id),
    cantidad: Number(item.cantidad),
  };
}

function mapPedidoFromDb(row) {
  return {
    id: row.id,
    clienteNombre: row.cliente_nombre ?? '',
    direccion: row.direccion ?? '',
    telefono: row.telefono ?? '',
    fechaPedido: row.fecha_pedido ?? '',
    detalleTortas: row.detalle_tortas ?? '',
    cantidadVentas: Number(row.cantidad_ventas ?? 1),
    totalVenta: Number(row.total_venta ?? 0),
    costoEstimado: Number(row.costo_estimado ?? 0),
    senaEntregada: Number(row.sena_entregada ?? 0),
    estado: row.estado ?? 'en preparacion',
    notas: row.notas ?? '',
  };
}

function mapPedidoToDb(item) {
  return {
    ...(item.id !== undefined && { id: item.id }),
    ...(item.clienteNombre !== undefined && {
      cliente_nombre: item.clienteNombre,
    }),
    ...(item.direccion !== undefined && { direccion: item.direccion }),
    ...(item.telefono !== undefined && { telefono: item.telefono }),
    ...(item.fechaPedido !== undefined && { fecha_pedido: item.fechaPedido }),
    ...(item.detalleTortas !== undefined && {
      detalle_tortas: item.detalleTortas,
    }),
    ...(item.cantidadVentas !== undefined && {
      cantidad_ventas: Number(item.cantidadVentas),
    }),
    ...(item.totalVenta !== undefined && {
      total_venta: Number(item.totalVenta),
    }),
    ...(item.costoEstimado !== undefined && {
      costo_estimado: Number(item.costoEstimado),
    }),
    ...(item.senaEntregada !== undefined && {
      sena_entregada: Number(item.senaEntregada),
    }),
    ...(item.estado !== undefined && { estado: item.estado }),
    ...(item.notas !== undefined && { notas: item.notas }),
  };
}

function mapPresupuestoFromDb(row) {
  return {
    id: row.id,
    numeroPresupuesto: row.numero_presupuesto ?? '',
    clienteNombre: row.cliente_nombre ?? '',
    clienteTelefono: row.cliente_telefono ?? '',
    clienteDireccion: row.cliente_direccion ?? '',
    fechaEntrega: row.fecha_entrega ?? '',
    detalleTortas: row.detalle_tortas ?? '',
    cantidadVentas: Number(row.cantidad_ventas ?? 1),
    totalVenta: Number(row.total_venta ?? 0),
    costoEstimado: Number(row.costo_estimado ?? 0),
    estado: row.estado ?? 'pendiente',
    createdAt: row.created_at ?? '',
  };
}

function mapPresupuestoToDb(item) {
  return {
    ...(item.id !== undefined && { id: item.id }),
    ...(item.numeroPresupuesto !== undefined && {
      numero_presupuesto: item.numeroPresupuesto,
    }),
    ...(item.clienteNombre !== undefined && {
      cliente_nombre: item.clienteNombre,
    }),
    ...(item.clienteTelefono !== undefined && {
      cliente_telefono: item.clienteTelefono,
    }),
    ...(item.clienteDireccion !== undefined && {
      cliente_direccion: item.clienteDireccion,
    }),
    ...(item.fechaEntrega !== undefined && {
      fecha_entrega: item.fechaEntrega || null,
    }),
    ...(item.detalleTortas !== undefined && {
      detalle_tortas: item.detalleTortas,
    }),
    ...(item.cantidadVentas !== undefined && {
      cantidad_ventas: Number(item.cantidadVentas),
    }),
    ...(item.totalVenta !== undefined && {
      total_venta: Number(item.totalVenta),
    }),
    ...(item.costoEstimado !== undefined && {
      costo_estimado: Number(item.costoEstimado),
    }),
    ...(item.estado !== undefined && { estado: item.estado }),
  };
}

function obtenerHoyIso() {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
}

function leerCache(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function escribirCache(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignora si el navegador bloquea storage
  }
}

function borrarCache(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignora errores de storage
  }
}

function App() {
  const [session, setSession] = useState(null);
  const [revisandoSesion, setRevisandoSesion] = useState(true);

  const userId = session?.user?.id || 'anon';
  const pestanaKey = `dulce_margen:${userId}:pestana`;
  const insumosKey = `dulce_margen:${userId}:insumos`;
  const recetasKey = `dulce_margen:${userId}:recetas`;
  const pedidosKey = `dulce_margen:${userId}:pedidos`;
  const presupuestosKey = `dulce_margen:${userId}:presupuestos`;

  const [pestana, setPestana] = useState('final');

  const [insumos, setInsumos] = useState(() => leerCache(insumosKey, []));
  const [recetas, setRecetas] = useState(() => leerCache(recetasKey, []));
  const [pedidos, setPedidos] = useState(() => leerCache(pedidosKey, []));
  const [presupuestos, setPresupuestos] = useState(() =>
    leerCache(presupuestosKey, [])
  );
  const [cargando, setCargando] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const cargoInicialRef = useRef(false);

  // Escucha sesión actual y cambios (login / logout)
  useEffect(() => {
    let montado = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!montado) return;
      const nextSession = data.session ?? null;
      setSession(nextSession);
      if (nextSession?.user?.id) {
        const uid = nextSession.user.id;
        setInsumos(leerCache(`dulce_margen:${uid}:insumos`, []));
        setRecetas(leerCache(`dulce_margen:${uid}:recetas`, []));
        setPedidos(leerCache(`dulce_margen:${uid}:pedidos`, []));
        setPresupuestos(leerCache(`dulce_margen:${uid}:presupuestos`, []));
      }
      setRevisandoSesion(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession ?? null);
        cargoInicialRef.current = false;

        if (!nextSession) {
          setInsumos([]);
          setRecetas([]);
          setPedidos([]);
          setPresupuestos([]);
          setErrorMsg('');
        } else {
          const uid = nextSession.user.id;
          setInsumos(leerCache(`dulce_margen:${uid}:insumos`, []));
          setRecetas(leerCache(`dulce_margen:${uid}:recetas`, []));
          setPedidos(leerCache(`dulce_margen:${uid}:pedidos`, []));
          setPresupuestos(leerCache(`dulce_margen:${uid}:presupuestos`, []));
        }
      }
    );

    return () => {
      montado = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Persiste caché por usuario
  useEffect(() => {
    if (!session?.user?.id) return;
    escribirCache(insumosKey, insumos);
  }, [session?.user?.id, insumosKey, insumos]);

  useEffect(() => {
    if (!session?.user?.id) return;
    escribirCache(recetasKey, recetas);
  }, [session?.user?.id, recetasKey, recetas]);

  useEffect(() => {
    if (!session?.user?.id) return;
    escribirCache(pedidosKey, pedidos);
  }, [session?.user?.id, pedidosKey, pedidos]);

  useEffect(() => {
    if (!session?.user?.id) return;
    escribirCache(presupuestosKey, presupuestos);
  }, [session?.user?.id, presupuestosKey, presupuestos]);

  // Fuerza guardado antes de ir a segundo plano en móvil/escritorio
  useEffect(() => {
    if (!session?.user?.id) return;

    const guardarCaches = () => {
      escribirCache(pestanaKey, pestana);
      escribirCache(insumosKey, insumos);
      escribirCache(recetasKey, recetas);
      escribirCache(pedidosKey, pedidos);
      escribirCache(presupuestosKey, presupuestos);
    };

    const guardarAntesDeOcultar = () => {
      if (document.visibilityState === 'hidden') {
        guardarCaches();
      }
    };

    document.addEventListener('visibilitychange', guardarAntesDeOcultar);
    window.addEventListener('pagehide', guardarCaches);

    return () => {
      document.removeEventListener('visibilitychange', guardarAntesDeOcultar);
      window.removeEventListener('pagehide', guardarCaches);
    };
  }, [
    session?.user?.id,
    pestanaKey,
    insumosKey,
    recetasKey,
    pedidosKey,
    presupuestosKey,
    pestana,
    insumos,
    recetas,
    pedidos,
    presupuestos,
  ]);

  // Carga datos desde Supabase sin borrar lo ya mostrado al volver de segundo plano
  useEffect(() => {
    if (!session) return;

    let cancelado = false;

    async function cargarDatos() {
      const tieneCache =
        insumos.length > 0 ||
        recetas.length > 0 ||
        pedidos.length > 0 ||
        presupuestos.length > 0;
      if (!cargoInicialRef.current && !tieneCache) {
        setCargando(true);
      }
      setErrorMsg('');

      const [resInsumos, resRecetas, resPedidos, resPresupuestos] =
        await Promise.all([
          supabase.from('insumos').select('*').order('id', { ascending: true }),
          supabase.from('recetas').select('*').order('id', { ascending: true }),
          supabase
            .from('pedidos')
            .select('*')
            .order('fecha_pedido', { ascending: false }),
          supabase
            .from('presupuestos')
            .select('*')
            .order('created_at', { ascending: false }),
        ]);

      if (cancelado) return;

      if (resInsumos.error) {
        setErrorMsg(`Error cargando insumos: ${resInsumos.error.message}`);
      } else {
        const datosInsumos = resInsumos.data ?? [];
        setInsumos(datosInsumos);
        escribirCache(insumosKey, datosInsumos);
      }

      if (resRecetas.error) {
        setErrorMsg((prev) =>
          prev
            ? `${prev} | Error cargando recetas: ${resRecetas.error.message}`
            : `Error cargando recetas: ${resRecetas.error.message}`
        );
      } else {
        const datosRecetas = (resRecetas.data ?? []).map(mapRecetaFromDb);
        setRecetas(datosRecetas);
        escribirCache(recetasKey, datosRecetas);
      }

      if (resPedidos.error) {
        setErrorMsg((prev) =>
          prev
            ? `${prev} | Error cargando pedidos: ${resPedidos.error.message}`
            : `Error cargando pedidos: ${resPedidos.error.message}`
        );
      } else {
        const datosPedidos = (resPedidos.data ?? []).map(mapPedidoFromDb);
        setPedidos(datosPedidos);
        escribirCache(pedidosKey, datosPedidos);
      }

      if (resPresupuestos.error) {
        setErrorMsg((prev) =>
          prev
            ? `${prev} | Error cargando presupuestos: ${resPresupuestos.error.message}`
            : `Error cargando presupuestos: ${resPresupuestos.error.message}`
        );
      } else {
        const datosPresupuestos = (resPresupuestos.data ?? []).map(
          mapPresupuestoFromDb
        );
        setPresupuestos(datosPresupuestos);
        escribirCache(presupuestosKey, datosPresupuestos);
      }

      cargoInicialRef.current = true;
      setCargando(false);
    }

    cargarDatos();

    return () => {
      cancelado = true;
    };
  }, [session?.user?.id]);

  async function cerrarSesion() {
    const uid = session?.user?.id;
    const { error } = await supabase.auth.signOut();
    if (error) {
      setErrorMsg(`No se pudo cerrar sesión: ${error.message}`);
      return;
    }
    if (uid) {
      borrarCache(`dulce_margen:${uid}:pestana`);
      borrarCache(`dulce_margen:${uid}:insumos`);
      borrarCache(`dulce_margen:${uid}:recetas`);
      borrarCache(`dulce_margen:${uid}:pedidos`);
      borrarCache(`dulce_margen:${uid}:presupuestos`);
    }
  }

  // --- Funciones CRUD para INSUMOS ---
  async function agregarInsumo(nuevoInsumo) {
    const fila = {
      id: nuevoInsumo.id ?? Date.now(),
      nombre: nuevoInsumo.nombre,
      presentacion: Number(nuevoInsumo.presentacion),
      precio: Number(nuevoInsumo.precio),
    };

    const { data, error } = await supabase
      .from('insumos')
      .insert([fila])
      .select()
      .single();

    if (error) {
      setErrorMsg(`No se pudo guardar el insumo: ${error.message}`);
      return;
    }

    setInsumos((prev) => [...prev, data]);
  }

  async function editarInsumo(id, campos) {
    const payload = {
      ...(campos.nombre !== undefined && { nombre: campos.nombre }),
      ...(campos.presentacion !== undefined && {
        presentacion: Number(campos.presentacion),
      }),
      ...(campos.precio !== undefined && { precio: Number(campos.precio) }),
    };

    const { data, error } = await supabase
      .from('insumos')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      setErrorMsg(`No se pudo actualizar el insumo: ${error.message}`);
      return;
    }

    setInsumos((prev) => prev.map((item) => (item.id === id ? data : item)));
  }

  async function borrarInsumo(id) {
    const { error } = await supabase.from('insumos').delete().eq('id', id);

    if (error) {
      setErrorMsg(`No se pudo borrar el insumo: ${error.message}`);
      return;
    }

    setInsumos((prev) => prev.filter((item) => item.id !== id));
    setRecetas((prev) => prev.filter((r) => r.insumoId !== id));
  }

  async function handleSetInsumos(actualizador) {
    const siguiente =
      typeof actualizador === 'function' ? actualizador(insumos) : actualizador;
    setInsumos(siguiente);

    const filas = siguiente.map((item) => ({
      id: item.id,
      nombre: item.nombre,
      presentacion: Number(item.presentacion),
      precio: Number(item.precio),
    }));

    if (filas.length > 0) {
      const { error } = await supabase.from('insumos').upsert(filas);
      if (error) setErrorMsg(`Error sincronizando insumos: ${error.message}`);
    }
  }

  // --- Funciones CRUD para RECETAS ---
  async function agregarReceta(nuevaReceta) {
    const filaDb = mapRecetaToDb({
      ...nuevaReceta,
      id: nuevaReceta.id ?? Date.now(),
    });

    const { data, error } = await supabase
      .from('recetas')
      .insert([filaDb])
      .select()
      .single();

    if (error) {
      setErrorMsg(`No se pudo guardar la receta: ${error.message}`);
      return;
    }

    setRecetas((prev) => [...prev, mapRecetaFromDb(data)]);
  }

  async function editarReceta(id, campos) {
    const payloadDb = {
      ...(campos.producto !== undefined && { producto: campos.producto }),
      ...(campos.insumoId !== undefined && { insumo_id: Number(campos.insumoId) }),
      ...(campos.cantidad !== undefined && { cantidad: Number(campos.cantidad) }),
    };

    const { data, error } = await supabase
      .from('recetas')
      .update(payloadDb)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      setErrorMsg(`No se pudo actualizar la receta: ${error.message}`);
      return;
    }

    setRecetas((prev) =>
      prev.map((r) => (r.id === id ? mapRecetaFromDb(data) : r))
    );
  }

  async function borrarReceta(id) {
    const { error } = await supabase.from('recetas').delete().eq('id', id);

    if (error) {
      setErrorMsg(`No se pudo borrar la receta: ${error.message}`);
      return;
    }

    setRecetas((prev) => prev.filter((r) => r.id !== id));
  }

  async function handleSetRecetas(actualizador) {
    const siguiente =
      typeof actualizador === 'function' ? actualizador(recetas) : actualizador;
    setRecetas(siguiente);

    const filas = siguiente.map(mapRecetaToDb);
    if (filas.length > 0) {
      const { error } = await supabase.from('recetas').upsert(filas);
      if (error) setErrorMsg(`Error sincronizando recetas: ${error.message}`);
    }
  }

  // --- Funciones CRUD para PRESUPUESTOS ---
  async function agregarPresupuesto(nuevoPresupuesto) {
    setErrorMsg('');

    const { data, error } = await supabase.rpc('crear_presupuesto_atomico', {
      p_cliente_nombre: nuevoPresupuesto.clienteNombre || 'Cliente sin nombre',
      p_cliente_telefono: nuevoPresupuesto.clienteTelefono || '',
      p_cliente_direccion: nuevoPresupuesto.clienteDireccion || '',
      p_fecha_entrega: nuevoPresupuesto.fechaEntrega || null,
      p_detalle_tortas: nuevoPresupuesto.detalleTortas || '',
      p_cantidad_ventas: Number(nuevoPresupuesto.cantidadVentas || 1),
      p_total_venta: Number(nuevoPresupuesto.totalVenta || 0),
      p_costo_estimado: Number(nuevoPresupuesto.costoEstimado || 0),
      p_estado: nuevoPresupuesto.estado ?? 'pendiente',
    });

    if (error) {
      const mensaje = `No se pudo guardar el presupuesto: ${error.message}`;
      setErrorMsg(mensaje);
      throw new Error(mensaje);
    }

    const filaRpc = Array.isArray(data) ? data[0] : data;
    const presupuestoCreado = mapPresupuestoFromDb({
      id: filaRpc?.id ?? Date.now(),
      numero_presupuesto:
        filaRpc?.numero_presupuesto ?? nuevoPresupuesto.numeroPresupuesto ?? '',
      cliente_nombre: nuevoPresupuesto.clienteNombre || 'Cliente sin nombre',
      cliente_telefono: nuevoPresupuesto.clienteTelefono || '',
      cliente_direccion: nuevoPresupuesto.clienteDireccion || '',
      fecha_entrega: nuevoPresupuesto.fechaEntrega || null,
      detalle_tortas: nuevoPresupuesto.detalleTortas || '',
      cantidad_ventas: Number(nuevoPresupuesto.cantidadVentas || 1),
      total_venta: Number(nuevoPresupuesto.totalVenta || 0),
      costo_estimado: Number(nuevoPresupuesto.costoEstimado || 0),
      estado: nuevoPresupuesto.estado ?? 'pendiente',
      created_at: new Date().toISOString(),
    });

    setPresupuestos((prev) => {
      const siguiente = [presupuestoCreado, ...prev];
      if (session?.user?.id) {
        escribirCache(presupuestosKey, siguiente);
      }
      return siguiente;
    });

    return presupuestoCreado;
  }

  async function rechazarPresupuesto(id) {
    const { data, error } = await supabase
      .from('presupuestos')
      .update({ estado: 'rechazado' })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      setErrorMsg(`No se pudo rechazar el presupuesto: ${error.message}`);
      return;
    }

    setPresupuestos((prev) =>
      prev.map((p) => (p.id === id ? mapPresupuestoFromDb(data) : p))
    );
  }

  async function borrarPresupuesto(id) {
    setErrorMsg('');
    const { error } = await supabase
      .from('presupuestos')
      .delete()
      .eq('id', id);

    if (error) {
      setErrorMsg(`No se pudo borrar el presupuesto: ${error.message}`);
      return;
    }

    setPresupuestos((prev) => {
      const siguiente = prev.filter((p) => p.id !== id);
      if (session?.user?.id) {
        escribirCache(presupuestosKey, siguiente);
      }
      return siguiente;
    });
  }

  async function confirmarPresupuesto(presupuesto, senaEntregada = 0) {
    const nuevoPedidoDb = mapPedidoToDb({
      id: Date.now(),
      clienteNombre: presupuesto.clienteNombre || 'Cliente sin nombre',
      telefono: presupuesto.clienteTelefono || '',
      direccion: presupuesto.clienteDireccion || '',
      fechaPedido: presupuesto.fechaEntrega || obtenerHoyIso(),
      detalleTortas: presupuesto.detalleTortas || '',
      cantidadVentas: Number(presupuesto.cantidadVentas || 1),
      totalVenta: Number(presupuesto.totalVenta || 0),
      costoEstimado: Number(presupuesto.costoEstimado || 0),
      senaEntregada: Number(senaEntregada || 0),
      estado: 'en preparacion',
      notas: presupuesto.numeroPresupuesto
        ? `Presupuesto: ${presupuesto.numeroPresupuesto}`
        : '',
    });

    const { data: pedidoCreado, error: errorPedido } = await supabase
      .from('pedidos')
      .insert([nuevoPedidoDb])
      .select()
      .single();

    if (errorPedido) {
      setErrorMsg(`No se pudo crear el pedido en Clientes: ${errorPedido.message}`);
      return;
    }

    const { data: presActualizado, error: errorPres } = await supabase
      .from('presupuestos')
      .update({ estado: 'confirmado' })
      .eq('id', presupuesto.id)
      .select()
      .single();

    if (errorPres) {
      setErrorMsg(
        `El pedido se creó, pero no se pudo actualizar el presupuesto: ${errorPres.message}`
      );
    } else if (presActualizado) {
      setPresupuestos((prev) =>
        prev.map((p) =>
          p.id === presupuesto.id ? mapPresupuestoFromDb(presActualizado) : p
        )
      );
    }

    setPedidos((prev) => [mapPedidoFromDb(pedidoCreado), ...prev]);
    setPestana('clientes');
  }

  // --- Funciones CRUD para CLIENTES / PEDIDOS ---
  async function agregarPedido(nuevoPedido) {
    const filaDb = mapPedidoToDb({
      ...nuevoPedido,
      id: nuevoPedido.id ?? Date.now(),
    });

    const { data, error } = await supabase
      .from('pedidos')
      .insert([filaDb])
      .select()
      .single();

    if (error) {
      setErrorMsg(`No se pudo guardar el pedido: ${error.message}`);
      return;
    }

    setPedidos((prev) => [mapPedidoFromDb(data), ...prev]);
  }

  async function editarPedido(id, campos) {
    const payloadDb = mapPedidoToDb(campos);

    const { data, error } = await supabase
      .from('pedidos')
      .update(payloadDb)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      setErrorMsg(`No se pudo actualizar el pedido: ${error.message}`);
      return;
    }

    setPedidos((prev) =>
      prev.map((p) => (p.id === id ? mapPedidoFromDb(data) : p))
    );
  }

  async function borrarPedido(id) {
    setErrorMsg('');
    const { error } = await supabase.from('pedidos').delete().eq('id', id);

    if (error) {
      setErrorMsg(`No se pudo borrar el pedido: ${error.message}`);
      return;
    }

    setPedidos((prev) => {
      const siguiente = prev.filter((p) => p.id !== id);
      if (session?.user?.id) {
        escribirCache(pedidosKey, siguiente);
      }
      return siguiente;
    });
  }

  if (revisandoSesion) {
    return (
      <div className="app-contenedor">
        <p className="app-cargando">Verificando sesión...</p>
      </div>
    );
  }

  if (!session) {
    return <LoginScreen />;
  }

  return (
    <div className="app-contenedor">
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          minWidth: 0,
        }}
      >
        <h1 className="app-titulo">
          <img
            src={logoDulceMargen}
            alt="Dulce Margen"
            className="app-titulo-banner"
          />
        </h1>
        <button
          type="button"
          onClick={cerrarSesion}
          style={{ flexShrink: 0, whiteSpace: 'nowrap' }}
        >
          Cerrar sesión
        </button>
      </div>

      {errorMsg && <p className="app-error">{errorMsg}</p>}

      {cargando ? (
        <p className="app-cargando">Cargando datos desde Supabase...</p>
      ) : (
        <>
          {pestana === 'precios' && (
            <ListaPreciosInsumos
              insumos={insumos}
              setInsumos={handleSetInsumos}
              onAgregarInsumo={agregarInsumo}
              onEditarInsumo={editarInsumo}
              onBorrarInsumo={borrarInsumo}
            />
          )}

          {pestana === 'recetas' && (
            <Recetas
              insumos={insumos}
              recetas={recetas}
              setRecetas={handleSetRecetas}
              onAgregarReceta={agregarReceta}
              onEditarReceta={editarReceta}
              onBorrarReceta={borrarReceta}
            />
          )}

          {pestana === 'final' && (
            <PrecioFinal
              insumos={insumos}
              recetas={recetas}
              presupuestos={presupuestos}
              userId={session.user.id}
              onGuardarPresupuesto={agregarPresupuesto}
            />
          )}

          {pestana === 'presupuestos' && (
            <Presupuestos
              presupuestos={presupuestos}
              onConfirmarPresupuesto={confirmarPresupuesto}
              onRechazarPresupuesto={rechazarPresupuesto}
              onBorrarPresupuesto={borrarPresupuesto}
            />
          )}

          {pestana === 'clientes' && (
            <Clientes
              pedidos={pedidos}
              onAgregarPedido={agregarPedido}
              onActualizarPedido={editarPedido}
              onBorrarPedido={borrarPedido}
            />
          )}

          {pestana === 'facturacion' && <Facturacion pedidos={pedidos} />}
        </>
      )}

      <BarraInferior pestana={pestana} setPestana={setPestana} />
    </div>
  );
}

export default App;