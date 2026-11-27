export const PRIORITY = {
  elevee:  { label: 'Élevée',  color: '#E53935', bg: '#FDECEA' },
  moyenne: { label: 'Moyenne', color: '#FB8C00', bg: '#FFF3E0' },
  faible:  { label: 'Faible',  color: '#43A047', bg: '#E8F5E9' },
};
export const STATUS = {
  a_faire:  { label: 'À faire',  color: '#1E88E5', bg: '#E3F2FD' },
  terminee: { label: 'Terminée', color: '#43A047', bg: '#E8F5E9' },
};
export const formatDate = (iso) => (iso ? new Date(iso).toLocaleDateString('fr-FR') : '');
