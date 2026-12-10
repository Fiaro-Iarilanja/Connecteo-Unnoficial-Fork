# 🏗️ Architecture Technique - Connecteo

## 1. 🧭 Vue Globale de l'Architecture

```
                                      📱 CONNECTEO
                                 React Native / Expo
                                          │
        ┌─────────────────────────────────┼─────────────────────────────────┐
        │                                 │                                 │
        ▼                                 ▼                                 ▼
┌─────────────────┐             ┌──────────────────┐             ┌──────────────────┐
│ 💬 MESSAGING    │             │ 🗺️ MAP           │             │ 🚨 ALERTS        │
├─────────────────┤             ├──────────────────┤             ├──────────────────┤
│ Conversation    │             │ Position         │             │ Détection zone   │
│ Messages 1-to-1 │             │ Proches          │             │ Entrée zone      │
│ Realtime/LoRa   │             │ Live Location    │             │ Proche impacté   │
└────────┬────────┘             │ Itinéraire       │             └────────┬─────────┘
         │                      │ Couverture réseau│                      │
         │                      └────────┬─────────┘                      │
         │                               │                                │
         └───────────────────────────────┼────────────────────────────────┘
                                         │
                                         ▼
                               ┌──────────────────┐
                               │  🔧 SERVICES     │
                               │   CORE ENGINE    │
                               └────────┬─────────┘
                                        │
                 ┌──────────────────────┼──────────────────────┐
                 ▼                      ▼                      ▼
        ┌────────────────┐     ┌────────────────┐     ┌────────────────┐
        │ ☁️ SUPABASE    │     │ 🖥️ MONITORING   │     │ 📡 ESP32 / LoRa│
        ├────────────────┤     ├────────────────┤     ├────────────────┤
        │ Database PostgreSQL│  │ Collecte Lat/Lng│   │ Transmission   │
        │ Realtime Engine│     │ Network status │     │ Hors réseau    │
        │ Auth & Storage │     │ Metriques      │     │ Maillage Relais│
        └────────────────┘     └────────────────┘     └────────────────┘
```

> Synthèse des modules applicatifs Connecteo et de leurs liaisons directes avec les couches d'infrastructures cloud, monitoring et matérielles.

---

## 2. 🌐 Les Deux Modes de Connecteo

### Mode Connecté vs Mode Hors Réseau

```
MODE CONNECTÉ                                MODE HORS RÉSEAU (OFF-GRID)

📱 USER A                                    📱 USER A
    │                                            │
    ▼                                            ▼
💬 CONNECTEO                                 💬 CONNECTEO
    │                                            │
    ▼                                            ▼
☁️ SUPABASE                                   📡 ESP32 + LoRa (Local)
    │                                            │
    ├──────────► 💾 DATABASE                     │ Radio High-Range
    │                                            ▼
    └──────────► 📡 REALTIME                    📡 ESP32 + LoRa (Relais/Dest)
                     │                           │
                     ▼                           ▼
                 📱 USER B                   📱 USER B
```

### Processus de Reconnexion et Synchronisation

```
📡 HORS RÉSEAU (Stockage local / File d'attente)
      │
      ├─► [Détection de la connectivité réseau]
      │
      ▼ (Internet disponible)
☁️ SYNCHRONISATION EN ARRIÈRE-PLAN
      │
      ▼
💾 SUPABASE (Database)
      │
      ▼
📱 HISTORIQUE ACTUALISÉ (User A & User B)
```

> Bascule automatique du protocole de transport selon le statut du réseau, suivie d'une synchronisation bidirectionnelle à la reconnexion.

---

## 3. 💬 Architecture de la Messagerie

```
┌──────────────┐
│ 👤 USER A    │
└──────┬───────┘
       │ participant
       ▼
┌─────────────────────────┐
│ 💬 CONVERSATION         │
├─────────────────────────┤
│ id                      │
│ user1_id                │
│ user2_id                │
└──────────┬──────────────┘
           │ contient
           ▼
┌─────────────────────────┐
│ 💬 MESSAGE              │
├─────────────────────────┤
│ id                      │
│ conversation_id         │
│ sender_id               │
│ content                 │
│ status                  │
│ created_at              │
└──────────┬──────────────┘
           │ distribue
           ▼
┌──────────────┐
│ 👤 USER B    │
└──────────────┘
```

### Cycle de Vie des Statuts de Message

```
[MESSAGE] ────► 📤 sent ────► 📥 delivered ────► 👁️ read
                   │
                   └─► ⚠️ Statuts gérés en local / sync Supabase
```

> Architecture MVP 1-to-1 orientée événements pour un suivi synchrone de l'état de chaque message.

---

## 4. 👥 Relations & Gestion des Proches

```
┌──────────────┐                             ┌──────────────┐
│ 👤 AKIRA     │                             │ 👤 BOB       │
└──────┬───────┘                             └──────┬───────┘
       │ demande                                    │
       ▼                                            │
┌─────────────────────────┐                         │
│ 👥 RELATION             │                         │
├─────────────────────────┤                         │
│ requester_id            │                         │
│ receiver_id             │                         │
│ status                  │                         │
└──────────┬──────────────┘                         │
           │                                        │
           ├────────────────────────┬───────────────┘
           ▼                        ▼
     ┌───────────┐            ┌───────────┐
     │ ACCEPTED  │            │ REJECTED  │
     └─────┬─────┘            └───────────┘
           │
           ▼
┌───────────────────────────────────────────────────────────┐
│ 👤 AKIRA ──────────── Lien actif ────────────► 👤 BOB    │
└─────────────────────────────────────────────────────┬─────┘
                                                      │
                                           Entre dans │
                                                      ▼
                                            🚨 ZONE BLANCHE
                                                      │
                                                      ▼
                                            🔔 AKIRA ALERTÉ
```

> Seuls les utilisateurs liés par un statut `ACCEPTED` reçoivent les alertes géofencées de leurs proches.

---

## 5. 📍 Location + 📶 Network

```
                            📱 TÉLÉPHONE
                                 │
                 ┌───────────────┴───────────────┐
                 ▼                               ▼
             📍 GPS                         📶 NETWORK
                 │                               │
                 ▼                               ▼
      ┌────────────────────┐          ┌────────────────────┐
      │ LATITUDE           │          │ 4G                 │
      │ LONGITUDE          │          │ 5G                 │
      │ UPDATED_AT         │          │ ESP                │
      └─────────┬──────────┘          │ NONE               │
                │                     └─────────┬──────────┘
                └──────────────┬────────────────┘
                               ▼
                    🔧 LOCATION / NETWORK
                            SERVICE
                               │
                ┌──────────────┼──────────────┐
                ▼              ▼              ▼
             🗺️ MAP       ☁️ SUPABASE     🖥️ MONITORING
```

> Traitement centralisé de la géolocalisation et du type de réseau avant distribution aux services consommateurs (Map, Sync Cloud, Monitoring).

---

## 6. 🗺️ Données Alimentant la Carte (MAP)

```
                                🗺️ MAP
                                  │
       ┌──────────────────────────┼──────────────────────────┐
       ▼                          ▼                          ▼
┌──────────────┐           ┌──────────────┐           ┌──────────────┐
│ 📍 POSITION  │           │ 👥 PROCHES   │           │ 📶 NETWORK   │
├──────────────┤           ├──────────────┤           ├──────────────┤
│ Latitude     │           │ Alice        │           │ 4G / 5G      │
│ Longitude    │           │ Bob          │           │ ESP / NONE   │
│ Accuracy     │           │ Charlie      │           │ Zones        │
└──────┬───────┘           └──────┬───────┘           └──────┬───────┘
       │                          │                          │
       └──────────────────────────┼──────────────────────────┘
                                  ▼
                        ┌──────────────────┐
                        │ 🚨 ZONES BLANCHES│
                        └──────────────────┘
```

### Flux du Live Location & Itinéraires

```
👤 USER A ──► 📍 LOCATION ──► 🔄 SYNCHRONISATION ──► 🗺️ MAP USER B ──► 🔴 POSITION LIVE
                                 (Realtime)
```

> Intégration en lecture seule pour le composant Carte : consommation directe des positions, statuts réseau, itinéraires et zones blanches recalculées.

---

## 7. 🚨 Alerts & 🔔 Notifications 
#### (Mbola mila dinika tsara ito fa suposition-ako fotsiny ito fa ny atw hono ngamba de mandefa alerte am ze olona aiky izy fa tsy voatery proche ).

```


                        📍 POSITION + 📶 NETWORK
                                    │
                                    ▼
                         ┌────────────────────┐
                         │   ZONE BLANCHE ?   │
                         └─────────┬──────────┘
                                   │
                         ┌─────────┴──────────┐
                         │                    │
                        NON                  OUI
                         │                    │
                         ▼                    ▼
                     [ Nominal ]    ┌────────────────────┐
                                    │ 🚨 ALERT ENGINE    │
                                    └─────────┬──────────┘
                                              │
                     ┌────────────────────────┼────────────────────────┐
                     ▼                        ▼                        ▼
           Proche hors zone          Entrée dans zone         Proche dans zone
                     │                        │                        │
                     └────────────────────────┼────────────────────────┘
                                              │
                                              ▼
                                      🔔 NOTIFICATION
                                              │
                                              ▼
                                           📱 USER
```

### Canal de Restitution des Alertes

```
📡 REALTIME ─────────────────────────► 📱 Mise à jour UI en direct (Badges, Carte)

🔔 NOTIFICATION SYSTEM ──────────────► 📱 Notification push OS / Alerte sonore
```

> Détection automatique des changements de zone d'un utilisateur et routage différencié entre l'IHM et l'OS.

---

## 8. ⚙️ Settings

```
┌────────────────────────────────────────────────────────┐
│ ⚙️ SETTINGS ENGINE                                     │
├───────────────────────────────┬────────────────────────┤
│ 🔔 Notifications    [ ON/OFF ]│ ──► Alert System & Push│
│ 📍 Localisation     [ ON/OFF ]│ ──► GPS Tracker        │
│ 📡 Mode relais      [ ON/OFF ]│ ──► ESP32 Mesh Daemon  │
└───────────────────────────────┴────────────────────────┘
```

> Commutateurs globaux activant ou coupant directement l'exécution des modules background correspondants.

---

## 9. 📡 ESP32 + LoRa + Relais

```
┌──────────────┐
│ 📱 USER A    │
└──────┬───────┘
       ▼ (Bluetooth / Serial)
┌──────────────┐
│ 📡 ESP32 A   │
│   + LoRa     │
└──────┬───────┘
       │
       │ 📻 FREQUENCE RADIO LORA
       ▼
┌──────────────┐
│ 📡 ESP32 B   │
│   + LoRa     │ ◄─── Mode relais actif (SETTINGS)
│   (RELAIS)   │
└──────┬───────┘
       │
       │ 📻 FREQUENCE RADIO LORA
       ▼
┌──────────────┐
│ 📡 ESP32 C   │
└──────┬───────┘
       ▼ (Bluetooth / Serial)
┌──────────────┐
│ 📱 USER B    │
└──────────────┘

⚠️ PROTOCOLE LORA À DÉFINIR
```

> Maillage radio P2P utilisant les terminaux ESP32 en mode relais intermédiaire pour étendre la portée hors réseau cellulaire.

---

## 10. 🖥️ Architecture Monitoring

```
📱 CONNECTEO APP
     │
     ├────── 📍 Position (Lat, Lng)
     ├────── 📶 Network status (4G, 5G, LoRa, None)
     └────── ⏱️ Timestamp (ISO-8601)
     │
     ▼
🖥️ MONITORING API / DASHBOARD

⚠️ À VALIDER AVEC L'ÉQUIPE MONITORING
```

> Flux unique de remontée des télémétries réseau et de géolocalisation vers la plateforme de monitoring.

---

## 11. ☁️ Modèle de Données Supabase

```
                        ┌─────────────────────┐
                        │ 👤 USERS            │
                        ├─────────────────────┤
                        │ id                  │
                        │ name                │
                        │ email               │
                        │ created_at          │
                        └──────────┬──────────┘
                                   │
         ┌─────────────────────────┼─────────────────────────┐
         │                         │                         │
         ▼                         ▼                         ▼
┌─────────────────────┐   ┌─────────────────────┐   ┌─────────────────────┐
│ 📍 LOCATIONS        │   │ 📶 NETWORK          │   │ ⚙️ SETTINGS         │
├─────────────────────┤   ├─────────────────────┤   ├─────────────────────┤
│ id                  │   │ id                  │   │ user_id             │
│ user_id             │   │ user_id             │   │ allow_notifs        │
│ latitude            │   │ type                │   │ allow_location      │
│ longitude           │   │ signal_strength     │   │ enable_relay        │
│ recorded_at         │   │ updated_at          │   │ updated_at          │
└─────────────────────┘   └─────────────────────┘   └─────────────────────┘

                         👤 USERS
                            │
                            ├────────────────────────┐
                            ▼                        ▼
                 ┌─────────────────────┐  ┌─────────────────────┐
                 │ 👥 RELATIONS        │  │ 🚨 ALERTS           │
                 ├─────────────────────┤  ├─────────────────────┤
                 │ id                  │  │ id                  │
                 │ requester_id        │  │ user_id             │
                 │ receiver_id         │  │ type                │
                 │ status              │  │ message             │
                 │ updated_at          │  │ triggered_at        │
                 └─────────────────────┘  └─────────────────────┘

                         👤 USERS
                            │
                            ▼
                 ┌─────────────────────┐
                 │ 💬 CONVERSATIONS    │
                 ├─────────────────────┤
                 │ id                  │
                 │ user1_id            │
                 │ user2_id            │
                 │ created_at          │
                 └──────────┬──────────┘
                            │
                            ▼
                 ┌─────────────────────┐
                 │ 💬 MESSAGES         │
                 ├─────────────────────┤
                 │ id                  │
                 │ conversation_id     │
                 │ sender_id           │
                 │ content             │
                 │ status              │
                 │ created_at          │
                 └─────────────────────┘
```

> Vue d'ensemble du schéma entité-association avec clé étrangère `user_id` comme pivot applicatif.

---

## 12. 🔄 Grand Flux Global Complexe & Détaillé

```
                                          📱 CONNECTEO APP
                                        (React Native / Expo)
                                                  │
         ┌────────────────────────────────────────┼────────────────────────────────────────┐
         │                                        │                                        │
         ▼                                        ▼                                        ▼
┌─────────────────────────┐            ┌─────────────────────────┐            ┌─────────────────────────┐
│ 💬 MESSAGING MODULE     │            │ 🗺️ MAP & TRACKING ENGINE │            │ 🚨 ALERTS & SAFETY      │
├─────────────────────────┤            ├─────────────────────────┤            ├─────────────────────────┤
│ • Gestion tchat 1-to-1  │            │ • Affichage carte       │            │ • Calcul zones blanches │
│ • Queue de msgs locaux  │            │ • Itinéraires & trajets │            │ • Détection hors-réseau │
│ • Statuts sent/read     │            │ • Calque réseau 4G/5G   │            │ • Déclencheur alerte    │
└────────────┬────────────┘            └────────────┬────────────┘            └────────────┬────────────┘
             │                                      │                                      │
             │                         ┌────────────┴────────────┐                         │
             │                         ▼                         ▼                         │
             │              ┌────────────────────┐    ┌────────────────────┐               │
             │              │ 📍 LOCATION        │    │ 📶 NETWORK         │               │
             │              ├────────────────────┤    ├────────────────────┤               │
             │              │ • Capture GPS live │    │ • Détection type   │               │
             │              │ • Coordonnées L/L  │    │ • Force du signal  │               │
             │              │ • Horodatage ISO   │    │ • Mode déconnecté  │               │
             │              └─────────┬──────────┘    └─────────┬──────────┘               │
             │                        │                         │                          │
             └────────────────────────┴────────────┬────────────┴──────────────────────────┘
                                                   │
                                                   ▼
                                     ┌───────────────────────────┐
                                     │ ⚙️ CORE DISPATCHER ENGINE │
                                     ├───────────────────────────┤
                                     │ • Application des Settings│
                                     │ • Routage selon réseau    │
                                     │ • Gestion du Mode Relais  │
                                     └─────────────┬─────────────┘
                                                   │
                 ┌─────────────────────────────────┼─────────────────────────────────┐
                 ▼                                 ▼                                 ▼
┌─────────────────────────────────┐   ┌─────────────────────────┐   ┌─────────────────────────────────┐
│ ☁️ SUPABASE BACKEND             │   │ 🖥️ MONITORING ENGINE    │   │ 📡 HARDWARE LORA MESH           │
├─────────────────────────────────┤   ├─────────────────────────┤   ├─────────────────────────────────┤
│ • Base PostgreSQL (11 tables)   │   │ • Ingestion temps réel  │   │ • Lien Serial/Bluetooth Local   │
│ • Realtime Pub/Sub WebSocket    │   │ • Métriques de présence │   │ • Envoi paquets radio LoRa      │
│ • Sync bidirectionnelle auto    │   │ • Cartographie réseau   │   │ • Maillage relais entre ESP32   │
└────────────────┬────────────────┘   └─────────────────────────┘   └────────────────┬────────────────┘
                 │                                                                   │
                 ▼                                                                   ▼
┌─────────────────────────────────┐                                 ┌─────────────────────────────────┐
│ 💾 PERSISTENCE & SYNC           │                                 │ 📡 RADIO TRANSMISSION           │
├─────────────────────────────────┤                                 ├─────────────────────────────────┤
│ • Historique disponible mobile  │                                 │ • Relais vers ESP32 tiers       │
│ • Actualisation en tâche de fond│                                 │ • Réception sur User B distant  │
│ • Distribution vers proches     │                                 │ • Reprise Sync dès réseau OS    │
└─────────────────────────────────┘                                 └─────────────────────────────────┘
```

```

MAZOTOA DOLY TSIKA O !
```
