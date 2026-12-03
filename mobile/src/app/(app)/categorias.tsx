import { useCallback, useState } from 'react';
import {
  Alert,
  FlatList,
  StyleSheet,
  View,
} from 'react-native';
import {
  ActivityIndicator,
  Appbar,
  Button,
  Divider,
  FAB,
  Icon,
  Surface,
  Text,
  TouchableRipple,
} from 'react-native-paper';
import { useFocusEffect, useRouter } from 'expo-router';

import { useAuthenticatedRequest } from '@/hooks/useAuthenticatedRequest';
import { categoriaService } from '@/services/categoria.service';
import { ApiError } from '@/services/api';

import type { Categoria } from '@/types/categoria.types';

export default function CategoriasScreen() {
  const router = useRouter();
  const request = useAuthenticatedRequest();

  const [categorias, setCategorias] = useState<Categoria[]>([]);

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);

  const [activo, setActivo] = useState(true);

  const [cambiandoId, setCambiandoId] = useState<number | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let vigente = true;

      async function cargarCategorias() {
        setCargando(true);
        setError(null);

        try {
          const resultado = await categoriaService.listar(request, activo);

          if (vigente) {
            setCategorias(resultado);
          }
        } catch (err) {
          if (!vigente) return;

          if (err instanceof ApiError) {
            if (err.status === 401) {
              return;
            }

            if (err.status === 403) {
              setError('No tienes permiso para consultar categorías.');
            } else {
              setError(err.message);
            }
          } else {
            setError(
              err instanceof Error
                ? err.message
                : 'No fue posible obtener las categorías.',
            );
          }
        } finally {
          if (vigente) {
            setCargando(false);
          }
        }
      }

      void cargarCategorias();

      return () => {
        vigente = false;
      };
    }, [request, recarga, activo]),
  );

  async function cambiarEstadoCategoria(
    categoriaId: number,
    nuevoEstado: boolean,
  ) {
    if (cambiandoId !== null) return;

    setCambiandoId(categoriaId);
    setErrorAccion(null);

    try {
      if (nuevoEstado) {
        await categoriaService.activar(request, categoriaId);
      } else {
        await categoriaService.desactivar(request, categoriaId);
      }

      setRecarga((actual) => actual + 1);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) return;

        if (err.status === 403) {
          setErrorAccion('No tienes permiso para cambiar el estado.');
        } else if (err.status === 404) {
          setErrorAccion('La categoría ya no existe.');
        } else {
          setErrorAccion(err.message);
        }
      } else {
        setErrorAccion(
          err instanceof Error
            ? err.message
            : 'No fue posible cambiar el estado.',
        );
      }
    } finally {
      setCambiandoId(null);
    }
  }

  function confirmarCambioEstado(categoria: Categoria) {
    if (cambiandoId !== null) return;

    const nuevoEstado = !categoria.activo;

    Alert.alert(
      nuevoEstado ? 'Activar categoría' : 'Desactivar categoría',
      nuevoEstado
        ? `¿Deseas activar "${categoria.nombre}"?`
        : `¿Deseas desactivar "${categoria.nombre}"? Los productos asociados no se eliminarán mediante esta operación.`,
      [
        {
          text: 'Cancelar',
          style: 'cancel',
        },
        {
          text: 'Confirmar',
          style: nuevoEstado ? 'default' : 'destructive',
          onPress: () => {
            void cambiarEstadoCategoria(categoria.id, nuevoEstado);
          },
        },
      ],
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated style={styles.appbar}>
        <Appbar.BackAction
          disabled={cambiandoId !== null}
          onPress={() => router.back()}
        />
        <Appbar.Content
          title="Categorías"
          titleStyle={styles.appbarTitle}
        />
        <Appbar.Action
          icon="refresh"
          accessibilityLabel="Actualizar categorías"
          disabled={cargando || cambiandoId !== null}
          onPress={() => setRecarga((actual) => actual + 1)}
        />
      </Appbar.Header>

      <View style={styles.tabsRow}>
        <TouchableRipple
          disabled={cambiandoId !== null}
          onPress={() => {
            setActivo(true);
            setErrorAccion(null);
          }}
          style={[styles.tabItem, activo && styles.tabActive]}
        >
          <Text
            variant="titleSmall"
            style={[styles.tabText, activo && styles.tabTextActive]}
          >
            Activas
          </Text>
        </TouchableRipple>

        <TouchableRipple
          disabled={cambiandoId !== null}
          onPress={() => {
            setActivo(false);
            setErrorAccion(null);
          }}
          style={[styles.tabItem, !activo && styles.tabActive]}
        >
          <Text
            variant="titleSmall"
            style={[styles.tabText, !activo && styles.tabTextActive]}
          >
            Inactivas
          </Text>
        </TouchableRipple>
      </View>

      {errorAccion ? (
        <Surface elevation={1} style={styles.errorAccionBox}>
          <Text variant="bodyMedium" style={styles.errorAccionText}>
            {errorAccion}
          </Text>
        </Surface>
      ) : null}

      {cargando ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text variant="bodyMedium" style={styles.subtitle}>
            Consultando categorías...
          </Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Icon source="alert-circle-outline" size={44} color="#DC2626" />
          <Text variant="bodyMedium" style={styles.errorText}>
            {error}
          </Text>
          <Button
            mode="contained"
            icon="refresh"
            onPress={() => setRecarga((actual) => actual + 1)}
          >
            Reintentar
          </Button>
        </View>
      ) : (
        <FlatList
          data={categorias}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <Text variant="bodySmall" style={styles.subtitle}>
                Administra las categorías de tus productos • {categorias.length}{' '}
                {activo ? 'activa(s)' : 'inactiva(s)'}
              </Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Icon source="shape-outline" size={42} color="#94A3B8" />
              <Text variant="bodyMedium" style={styles.subtitle}>
                {activo
                  ? 'No hay categorías activas.'
                  : 'No hay categorías inactivas.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Surface elevation={1} style={styles.card}>
              <TouchableRipple
                disabled={cambiandoId !== null}
                onPress={() =>
                  router.push({
                    pathname: '/categorias/editar',
                    params: {
                      id: String(item.id),
                    },
                  })
                }
                style={styles.cardBodyRipple}
              >
                <View style={styles.cardBody}>
                  <View style={styles.cardTopRow}>
                    <View style={styles.badgesRow}>
                      <View
                        style={[
                          styles.statusPill,
                          item.activo
                            ? styles.pillActiva
                            : styles.pillInactiva,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPill,
                            item.activo
                              ? styles.pillActivaText
                              : styles.pillInactivaText,
                          ]}
                        >
                          {item.activo ? 'Activa' : 'Inactiva'}
                        </Text>
                      </View>

                      <View style={styles.idPill}>
                        <Text style={styles.idPillText}>#{item.id}</Text>
                      </View>
                    </View>

                    <Text variant="labelLarge" style={styles.editLinkText}>
                      Editar →
                    </Text>
                  </View>

                  <Text variant="headlineSmall" style={styles.categoryName}>
                    {item.nombre}
                  </Text>
                </View>
              </TouchableRipple>

              <Divider style={styles.cardDivider} />

              <TouchableRipple
                disabled={cambiandoId !== null}
                onPress={() => confirmarCambioEstado(item)}
                style={styles.cardFooterRipple}
              >
                <View style={styles.cardFooter}>
                  {cambiandoId === item.id ? (
                    <ActivityIndicator
                      size="small"
                      color={item.activo ? '#DC2626' : '#2563EB'}
                    />
                  ) : (
                    <Text
                      variant="labelLarge"
                      style={[
                        styles.footerActionText,
                        item.activo
                          ? styles.deactivateText
                          : styles.activateText,
                        cambiandoId !== null && styles.disabled,
                      ]}
                    >
                      {item.activo ? 'Desactivar' : 'Activar'}
                    </Text>
                  )}
                </View>
              </TouchableRipple>
            </Surface>
          )}
        />
      )}

      <FAB
        icon="plus"
        label="Nueva"
        color="#FFFFFF"
        disabled={cambiandoId !== null}
        style={styles.fab}
        onPress={() => router.push('/categorias/nueva')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  appbar: {
    backgroundColor: '#FFFFFF',
  },
  appbarTitle: {
    fontWeight: '700',
    color: '#162033',
  },
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tabItem: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    backgroundColor: '#2563EB',
    borderBottomColor: '#1D4ED8',
  },
  tabText: {
    color: '#475569',
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  errorAccionBox: {
    marginHorizontal: 16,
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
  },
  errorAccionText: {
    color: '#991B1B',
    fontWeight: '600',
  },
  list: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 96,
    gap: 14,
    flexGrow: 1,
  },
  listHeader: {
    marginBottom: 2,
  },
  subtitle: {
    color: '#64748B',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  cardBodyRipple: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
  },
  cardBody: {
    gap: 10,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  pillActiva: {
    backgroundColor: '#DCFCE7',
  },
  pillActivaText: {
    color: '#15803D',
    fontSize: 12,
    fontWeight: '700',
  },
  pillInactiva: {
    backgroundColor: '#FEE2E2',
  },
  pillInactivaText: {
    color: '#DC2626',
    fontSize: 12,
    fontWeight: '700',
  },
  idPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  idPillText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '600',
  },
  editLinkText: {
    color: '#2563EB',
    fontWeight: '700',
  },
  categoryName: {
    color: '#162033',
    fontWeight: '800',
  },
  cardDivider: {
    backgroundColor: '#E2E8F0',
  },
  cardFooterRipple: {
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  cardFooter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerActionText: {
    fontWeight: '700',
  },
  deactivateText: {
    color: '#DC2626',
  },
  activateText: {
    color: '#2563EB',
  },
  disabled: {
    opacity: 0.5,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 14,
    padding: 24,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 10,
  },
  errorText: {
    color: '#DC2626',
    textAlign: 'center',
  },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 20,
    backgroundColor: '#2563EB',
    borderRadius: 16,
  },
});