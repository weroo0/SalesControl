import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import {
  ActivityIndicator,
  Appbar,
  Button,
  Chip,
  Divider,
  Icon,
  Surface,
  Text,
  TouchableRipple,
} from 'react-native-paper';
import { useFocusEffect, useRouter } from 'expo-router';

import { useAuthenticatedRequest } from '@/hooks/useAuthenticatedRequest';
import { clienteService } from '@/services/cliente.service';
import { ApiError } from '@/services/api';

import type {
  ClienteConDeuda,
  ClientesConDeudaResponse,
} from '@/types/deuda.types';

const formatoMoneda = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
});

function formatearDinero(valor?: string | number | null): string {
  if (valor === null || valor === undefined || valor === '') {
    return formatoMoneda.format(0);
  }

  const numero = Number(valor);

  if (!Number.isFinite(numero)) {
    return String(valor);
  }

  return formatoMoneda.format(numero);
}

function formatearDineroCompacto(valor?: string | number | null): string {
  if (valor === null || valor === undefined || valor === '') {
    return formatoMoneda.format(0);
  }

  const numero = Number(valor);

  if (!Number.isFinite(numero)) {
    return String(valor);
  }

  if (Math.abs(numero) >= 1000) {
    const miles = numero / 1000;
    const texto = Number.isInteger(miles) ? String(miles) : miles.toFixed(1);
    return `$${texto}k`;
  }

  return formatoMoneda.format(numero);
}

function formatearFecha(valor: string): string {
  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    return valor;
  }

  return fecha.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/Mexico_City',
  });
}

export default function ClientesConDeudaScreen() {
  const router = useRouter();
  const request = useAuthenticatedRequest();

  const [respuesta, setRespuesta] =
    useState<ClientesConDeudaResponse | null>(null);

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let vigente = true;

      async function cargarDeudas() {
        setCargando(true);
        setError(null);

        try {
          const resultado = await clienteService.listarConDeuda(request);

          if (vigente) {
            setRespuesta(resultado);
          }
        } catch (err) {
          if (!vigente) return;

          if (err instanceof ApiError) {
            if (err.status === 401) {
              return;
            }

            if (err.status === 403) {
              setError(
                'No tienes permiso para consultar los adeudos.'
              );
            } else {
              setError(err.message);
            }
          } else {
            setError(
              err instanceof Error
                ? err.message
                : 'No se pudieron consultar los adeudos.'
            );
          }
        } finally {
          if (vigente) {
            setCargando(false);
          }
        }
      }

      void cargarDeudas();

      return () => {
        vigente = false;
      };
    }, [request, recarga])
  );

  function abrirCliente(cliente: ClienteConDeuda) {
    router.push({
      pathname: '/clientes/[id]',
      params: {
        id: String(cliente.id),
      },
    });
  }

  return (
    <View style={styles.container}>
      <Appbar.Header elevated style={styles.appbar}>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content
          title="Clientes con deuda"
          titleStyle={styles.appbarTitle}
        />
        <Appbar.Action
          icon="refresh"
          accessibilityLabel="Actualizar información financiera"
          disabled={cargando}
          onPress={() => setRecarga((actual) => actual + 1)}
        />
      </Appbar.Header>

      {cargando ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" />
          <Text variant="bodyMedium" style={styles.secondaryText}>
            Consultando información financiera...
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
      ) : respuesta ? (
        <FlatList
          data={respuesta.clientes}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={styles.summary}>
              <View style={styles.summaryHeaderRow}>
                <Text variant="titleMedium" style={styles.sectionTitle}>
                  Resumen de cobranza
                </Text>
                <Text variant="bodySmall" style={styles.secondaryText}>
                  {formatearFecha(respuesta.periodo.inicio)} -{' '}
                  {formatearFecha(respuesta.periodo.fin)}
                </Text>
              </View>

              <View style={styles.totalsRow}>
                <Surface elevation={1} style={styles.receivableCard}>
                  <View style={styles.summaryCardTop}>
                    <Text
                      variant="labelMedium"
                      numberOfLines={1}
                      style={styles.receivableLabel}
                    >
                      Total por cobrar
                    </Text>
                    <Icon
                      source="cash-clock"
                      size={18}
                      color="#1D4ED8"
                    />
                  </View>
                  <Text
                    variant="titleLarge"
                    adjustsFontSizeToFit
                    numberOfLines={1}
                    style={styles.totalAmount}
                  >
                    {formatearDinero(respuesta.resumen.totalPorCobrar)}
                  </Text>
                </Surface>

                <Surface elevation={1} style={styles.collectedCard}>
                  <View style={styles.summaryCardTop}>
                    <Text
                      variant="labelMedium"
                      numberOfLines={1}
                      style={styles.collectedLabel}
                    >
                      Cobrado esta semana
                    </Text>
                    <Icon
                      source="cash-check"
                      size={18}
                      color="#15803D"
                    />
                  </View>
                  <Text
                    variant="titleLarge"
                    adjustsFontSizeToFit
                    numberOfLines={1}
                    style={styles.collectedAmount}
                  >
                    {formatearDinero(respuesta.resumen.totalCobradoEstaSemana)}
                  </Text>
                </Surface>
              </View>

              <View style={styles.statsRow}>
                <Chip
                  mode="outlined"
                  compact
                  style={styles.statChip}
                  textStyle={styles.statChipText}
                >
                  <Text style={styles.statNumberInline}>
                    {respuesta.resumen.clientesConDeuda}
                  </Text>{' '}
                  Con deuda
                </Chip>

                <Chip
                  mode="outlined"
                  compact
                  style={styles.statChip}
                  textStyle={styles.statChipText}
                >
                  <Text style={styles.statNumberInline}>
                    {respuesta.resumen.clientesConDeudaQuePagaron}
                  </Text>{' '}
                  Abonaron
                </Chip>

                <Chip
                  mode="outlined"
                  compact
                  style={styles.statChip}
                  textStyle={styles.statChipText}
                >
                  <Text style={styles.statNumberInline}>
                    {respuesta.resumen.clientesConDeudaQueNoPagaron}
                  </Text>{' '}
                  Sin abonos
                </Chip>
              </View>

              <Text variant="titleMedium" style={styles.listSectionTitle}>
                Clientes con saldo pendiente
              </Text>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Icon
                source="account-cash-outline"
                size={42}
                color="#94A3B8"
              />
              <Text variant="bodyMedium" style={styles.secondaryText}>
                No se encontraron clientes con deuda.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Surface elevation={1} style={styles.clientCard}>
              <TouchableRipple
                onPress={() => abrirCliente(item)}
                style={styles.clientRipple}
              >
                <View style={styles.clientInner}>
                  <View style={styles.clientTopRow}>
                    <View style={styles.clientNameGroup}>
                      <Text
                        variant="titleMedium"
                        numberOfLines={1}
                        style={styles.clientName}
                      >
                        {item.nombre}
                      </Text>

                      <View
                        style={[
                          styles.statusBadge,
                          item.activo
                            ? styles.badgeActivo
                            : styles.badgeInactivo,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusBadge,
                            item.activo
                              ? styles.badgeActivoText
                              : styles.badgeInactivoText,
                          ]}
                        >
                          {item.activo ? 'activo' : 'inactivo'}
                        </Text>
                      </View>
                    </View>

                    <Text variant="titleLarge" style={styles.clientBalance}>
                      {formatearDinero(item.saldo)}
                    </Text>
                  </View>

                  <View style={styles.clientMiddleRow}>
                    <View style={styles.phoneGroup}>
                      <Icon
                        source="phone-outline"
                        size={14}
                        color="#64748B"
                      />
                      <Text
                        variant="bodySmall"
                        numberOfLines={1}
                        style={styles.phoneText}
                      >
                        {item.telefono || 'Sin teléfono'}
                      </Text>
                    </View>

                    <View style={styles.totalsInlineGroup}>
                      <Text
                        variant="bodySmall"
                        numberOfLines={1}
                        style={styles.compactTotalsText}
                      >
                        Ventas: {formatearDineroCompacto(item.totalVentas)}
                      </Text>
                      <Text variant="bodySmall" style={styles.separatorText}>
                        |
                      </Text>
                      <Text
                        variant="bodySmall"
                        numberOfLines={1}
                        style={styles.compactTotalsText}
                      >
                        Pagos: {formatearDineroCompacto(item.totalPagos)}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.viewActionRow}>
                    <Text variant="labelLarge" style={styles.openDetailText}>
                      Ver →
                    </Text>
                  </View>

                  <Divider style={styles.cardDivider} />

                  <View style={styles.weeklyStatusRow}>
                    <Text
                      variant="bodyMedium"
                      style={[
                        styles.weeklyStatusText,
                        item.pagoEstaSemana
                          ? styles.paidThisWeek
                          : styles.notPaidThisWeek,
                      ]}
                    >
                      {item.pagoEstaSemana
                        ? `Abonó ${formatearDinero(item.totalPagadoEstaSemana)} esta semana`
                        : 'Sin abonos esta semana'}
                    </Text>
                  </View>
                </View>
              </TouchableRipple>
            </Surface>
          )}
        />
      ) : (
        <View style={styles.center}>
          <Text variant="bodyMedium" style={styles.secondaryText}>
            No hay información disponible.
          </Text>
        </View>
      )}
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
  list: {
    padding: 16,
    paddingBottom: 32,
    gap: 12,
    flexGrow: 1,
  },
  summary: {
    gap: 10,
    marginBottom: 4,
  },
  summaryHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
    flexWrap: 'wrap',
  },
  sectionTitle: {
    color: '#162033',
    fontWeight: '700',
  },
  listSectionTitle: {
    color: '#162033',
    fontWeight: '700',
    marginTop: 6,
  },
  secondaryText: {
    color: '#64748B',
  },
  totalsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  receivableCard: {
    flex: 1,
    backgroundColor: '#EFF6FF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    padding: 14,
    gap: 6,
  },
  summaryCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
  },
  receivableLabel: {
    flex: 1,
    color: '#1E3A8A',
    fontWeight: '600',
  },
  totalAmount: {
    color: '#162033',
    fontWeight: '800',
  },
  collectedCard: {
    flex: 1,
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    padding: 14,
    gap: 6,
  },
  collectedLabel: {
    flex: 1,
    color: '#166534',
    fontWeight: '600',
  },
  collectedAmount: {
    color: '#15803D',
    fontWeight: '800',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  statChip: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
    borderRadius: 12,
  },
  statChipText: {
    fontSize: 12,
    color: '#334155',
    textAlign: 'center',
  },
  statNumberInline: {
    fontWeight: '800',
    color: '#162033',
  },
  clientCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  clientRipple: {
    padding: 16,
  },
  clientInner: {
    gap: 8,
  },
  clientTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  clientNameGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  clientName: {
    color: '#162033',
    fontWeight: '700',
    flexShrink: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  badgeActivo: {
    backgroundColor: '#DCFCE7',
  },
  badgeActivoText: {
    color: '#15803D',
    fontSize: 11,
    fontWeight: '700',
  },
  badgeInactivo: {
    backgroundColor: '#FEE2E2',
  },
  badgeInactivoText: {
    color: '#DC2626',
    fontSize: 11,
    fontWeight: '700',
  },
  clientBalance: {
    fontWeight: '800',
    color: '#162033',
  },
  clientMiddleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  phoneGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  phoneText: {
    color: '#64748B',
    flexShrink: 1,
  },
  totalsInlineGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  separatorText: {
    color: '#94A3B8',
  },
  compactTotalsText: {
    color: '#475569',
    fontWeight: '500',
  },
  viewActionRow: {
    alignItems: 'flex-end',
  },
  openDetailText: {
    color: '#2563EB',
    fontWeight: '700',
  },
  cardDivider: {
    backgroundColor: '#E2E8F0',
    marginVertical: 2,
  },
  weeklyStatusRow: {
    alignItems: 'center',
    paddingTop: 2,
  },
  weeklyStatusText: {
    fontWeight: '700',
    textAlign: 'center',
  },
  paidThisWeek: {
    color: '#16845D',
  },
  notPaidThisWeek: {
    color: '#D97706',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 14,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    gap: 10,
  },
  errorText: {
    color: '#DC2626',
    textAlign: 'center',
  },
});