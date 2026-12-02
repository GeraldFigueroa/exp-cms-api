# Arquitectura y modelo de datos

## Diagrama de arquitectura

```mermaid
flowchart LR
    Visitor[Visitante, autor o administrador] --> Browser[Navegador]
    Browser --> UI[HTML, Bootstrap y JavaScript]
    UI --> Client[Cliente API fetch / async-await]
    Client --> API[API REST Express]
    API --> Middleware[Autenticación, autorización, validación y errores]
    Middleware --> Routes[Rutas por dominio]
    Routes --> Controller[Controlador: HTTP y coordinación]
    Controller --> Service[Servicio: reglas de negocio]
    Service --> Models[Modelos Mongoose]
    Models --> Mongo[(MongoDB)]
```

La separación controlador/servicio es el diseño lógico para mantener la API modular. En la aplicación consolidada, varios controladores y reglas de negocio permanecen dentro de sus módulos de rutas; las entregas API duplicadas del equipo sí contienen carpetas `controllers` y `services`, pero no se copiaron como una segunda aplicación por sus diferentes roles y estados.

## Diagrama de entidades

```mermaid
erDiagram
    USER ||--o| BLOG : owns
    USER ||--o{ POST : authors
    BLOG ||--o{ POST : contains
    CATEGORY o|--o{ POST : classifies
    POST ||--o{ COMMENT : receives
    USER ||--o{ COMMENT : writes
    POST ||--o{ REACTION : receives
    USER ||--o{ REACTION : gives
    USER ||--o{ REPORT : submits
    USER o|--o{ REPORT : resolves

    USER {
        ObjectId _id PK
        string name
        string username UK
        string email UK
        string passwordHash
        string role
        string status
    }
    BLOG {
        ObjectId _id PK
        ObjectId ownerId FK
        string name
        string slug UK
        string status
    }
    POST {
        ObjectId _id PK
        ObjectId blogId FK
        ObjectId authorId FK
        ObjectId categoryId FK
        string slug UK
        string status
        date publishedAt
    }
    CATEGORY {
        ObjectId _id PK
        string name UK
        string slug UK
        string status
    }
    COMMENT {
        ObjectId _id PK
        ObjectId postId FK
        ObjectId authorId FK
        string status
    }
    REACTION {
        ObjectId _id PK
        ObjectId postId FK
        ObjectId userId FK
        string type
    }
    REPORT {
        ObjectId _id PK
        string targetType
        ObjectId targetId
        ObjectId reportedBy FK
        ObjectId resolvedBy FK
        string status
    }
```

## Justificación del modelo

- `Post.blogId` permite consultar rápidamente las publicaciones de un blog; `Post.authorId` se conserva además para consultas del autor y comprobaciones de propiedad sin recorrer primero todos sus blogs. Al crear un artículo, el backend toma ambos valores del usuario autenticado y de su blog, no de valores confiados al cliente.
- `Blog.ownerId` tiene un índice para consultas por propietario. `Blog.slug` es único para resolver páginas públicas.
- Los `slug` de publicaciones, correos, nombres de usuario y categorías son únicos para impedir duplicados.
- `Reaction` tiene un índice único compuesto `{ postId, userId, type }`; evita reacciones duplicadas incluso ante solicitudes concurrentes.
- `Comment` se indexa por `{ postId, createdAt }` para listar comentarios cronológicamente.
- Las referencias se mantienen al desactivar categorías, usuarios o blogs. El estado oculta contenido sin borrar registros relacionados.
- `Report.targetId` es polimórfico: `targetType` define si apunta a un post, comentario, blog o usuario. Por eso se valida el documento de destino en la API.

## Índices implementados

- `User`: `email` y `username` únicos.
- `Blog`: `slug` único y `ownerId` indexado.
- `Post`: `slug` único; índices por `{ status, publishedAt }`, `{ authorId, status }` y `{ blogId, status }`.
- `Category`: `name` y `slug` únicos.
- `Comment`: `{ postId, createdAt }`.
- `Reaction`: `{ postId, userId, type }` único.
- `Report`: `{ status, createdAt }` y unicidad parcial de reporte pendiente por usuario y destino.
