# Contrat de communication LoRa pour Connecteo

## Objectif

Ce document décrit le contrat logiciel minimal pour le mode réduit Connecteo sans internet. Le but est d’assurer que le logiciel reste fonctionnel quand la connectivité Internet est absente, tout en gardant une liaison radio LoRa disponible pour les messages, les SOS et les positions.

## Règles de base

- Le mode logique est `online` quand Internet est disponible.
- Le mode logique est `lora` quand Internet est indisponible mais que la liaison LoRa est disponible.
- Le mode ne doit jamais passer à un état bloquant ; la radio reste la voie de secours prioritaire.
- Les messages non transmissibles immédiatement doivent rester dans une file persistante.
- Un message n’est validé comme transmis que lorsque le service de liaison confirme le succès.

## Limites de trame

- La charge utile d’un message radio ne doit pas dépasser 200 octets.
- Un message texte court est limité à 6 fragments dans le contrat cible, afin de rester compatible avec le firmware.
- Le système doit afficher la taille réelle dans la saisie et refuser les messages qui dépassent la limite sans tronquer silencieusement le texte.

## États de message

- waiting : en attente
- sending : en cours de transmission
- sent : transmis par radio
- delivered : accusé de réception valide
- synced : synchronisé avec le serveur
- failed : échec temporaire ou définitif

## Priorisation

1. SOS
2. Messages
3. Positions

La priorité du SOS doit toujours être respectée, notamment en présence de saturation radio ou de bande passante limitée.

## Chiffrement et sécurité

Le projet doit garder un mécanisme de chiffrement compatible React Native. Le choix actuel n’est pas imposé par le firmware, mais le design doit inclure :

- un identifiant de conversation stable,
- une clé de session par conversation,
- une stratégie de rotation et de stockage sécurisé,
- le calcul de l’overhead dans le paquet LoRa,
- une validation de l’authenticité des messages et des accusés.

Le chiffrement doit être validé par des tests de round-trip avant toute mise en production sur le vrai matériel.

## Passerelle Internet

Quand un téléphone connecté reçoit un SOS radio, il doit le relayer vers le backend via une route sécurisée. Les doublons doivent être évités à l’aide d’un identifiant stable stable. La transmission serveur ne doit pas bloquer la réception radio.

## État de la liaison

Le système doit séparer clairement :

- la disponibilité Internet,
- la disponibilité de la liaison LoRa,
- la disponibilité Bluetooth / BLE,
- le statut d’envoi du message.

## Limites connues du projet actuel

Le dépôt ne fournit pas encore l’implémentation complète de la vraie pile LoRa, BLE et Supabase. Les éléments suivants sont donc conçus comme un socle logiciel compatible avec le mode réduit plutôt qu’une validation fonctionnelle sur du matériel réel.
