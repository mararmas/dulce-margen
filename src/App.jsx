import { useEffect, useRef, useState } from 'react';
import { supabase } from './supabaseClient';
import { usePersistedState } from './hooks/usePersistedState';
import './index.css';
import LoginScreen from './LoginScreen';
import ListaPreciosInsumos from './Components/ListaPreciosInsumos';
import Recetas from './Components/Recetas';
import PrecioFinal from './Components/PrecioFinal';
import BarraInferior from './Components/BarraInferior';
import iconoPastel from './assets/icono-pastel.png';
import textoDulceMargen from './assets/texto-dulce-margen.png';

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

  const [pestana, setPestana] = usePersistedState(pestanaKey, 'precios');
  const [insumos, setInsumos] = useState(() => leerCache(insumosKey, []));
  const [recetas, setRecetas] = useState(() => leerCache(recetasKey, []));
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
          setErrorMsg('');
        } else {
          const uid = nextSession.user.id;
          setInsumos(leerCache(`dulce_margen:${uid}:insumos`, []));
          setRecetas(leerCache(`dulce_margen:${uid}:recetas`, []));
        }
      }
    );

    return () => {
      montado = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Persiste caché de insumos y recetas por usuario
  useEffect(() => {
    if (!session?.user?.id) return;
    escribirCache(insumosKey, insumos);
  }, [session?.user?.id, insumosKey, insumos]);

  useEffect(() => {
    if (!session?.user?.id) return;
    escribirCache(recetasKey, recetas);
  }, [session?.user?.id, recetasKey, recetas]);

  // Fuerza guardado antes de ir a segundo plano en móvil/escritorio
  useEffect(() => {
    if (!session?.user?.id) return;

    const guardarAntesDeOcultar = () => {
      if (document.visibilityState === 'hidden') {
        escribirCache(pestanaKey, pestana);
        escribirCache(insumosKey, insumos);
        escribirCache(recetasKey, recetas);
      }
    };

    const guardarEnPageHide = () => {
      escribirCache(pestanaKey, pestana);
      escribirCache(insumosKey, insumos);
      escribirCache(recetasKey, recetas);
    };

    document.addEventListener('visibilitychange', guardarAntesDeOcultar);
    window.addEventListener('pagehide', guardarEnPageHide);

    return () => {
      document.removeEventListener('visibilitychange', guardarAntesDeOcultar);
      window.removeEventListener('pagehide', guardarEnPageHide);
    };
  }, [session?.user?.id, pestanaKey, insumosKey, recetasKey, pestana, insumos, recetas]);

  // Carga datos desde Supabase sin borrar lo ya mostrado al volver de segundo plano
  useEffect(() => {
    if (!session) return;

    let cancelado = false;

    async function cargarDatos() {
      const tieneCache = insumos.length > 0 || recetas.length > 0;
      if (!cargoInicialRef.current && !tieneCache) {
        setCargando(true);
      }
      setErrorMsg('');

      const [resInsumos, resRecetas] = await Promise.all([
        supabase.from('insumos').select('*').order('id', { ascending: true }),
        supabase.from('recetas').select('*').order('id', { ascending: true }),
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
        }}
      >
        <h1 className="app-titulo">
          <img
            src={iconoPastel}
            alt="Dulce Margen"
            className="app-titulo-icono"
          />
          <img
            src={textoDulceMargen}
            alt="Dulce Margen"
            className="app-titulo-texto-img"
          />
        </h1>
        <button type="button" onClick={cerrarSesion}>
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
            <PrecioFinal insumos={insumos} recetas={recetas} />
          )}
        </>
      )}

      <BarraInferior pestana={pestana} setPestana={setPestana} />
    </div>
  );
}

export default App;