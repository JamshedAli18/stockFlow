def paginate(query, page: int, size: int) -> dict:
    total = query.order_by(None).count()
    items = query.offset((page - 1) * size).limit(size).all()
    return {"items": items, "total": total, "page": page, "size": size}
