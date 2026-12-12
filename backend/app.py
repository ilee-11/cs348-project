from flask import Flask, jsonify, request
from flask_cors import CORS
from db import get_connection

app = Flask(__name__)
CORS(app)

@app.route("/")
def hello_world():
    return jsonify({"message": "Hello, World!"})

@app.get("/api/health")
def health():
    connection = get_connection()
    cur = connection.cursor(dictionary=True)
    cur.execute("SELECT COUNT(*) AS reviews FROM Reviews")
    result = cur.fetchone()
    cur.close()
    connection.close()
    return jsonify(result)

@app.get("/api/reviews")
def get_all_reviews():
    connection = get_connection()
    cur = connection.cursor(dictionary=True)
    try:
        cur.execute(
            "SELECT rev.ReviewId AS review_id, "
            "       res.Name AS restaurant, "
            "       u.Username AS username, "
            "       rev.Rating AS rating, "
            "       CAST(rev.`Date` AS CHAR) AS visit_date, "
            "       rev.SpentPerPerson AS spend_per_person "
            "FROM RestaurantReviewer.Reviews rev "
            "INNER JOIN RestaurantReviewer.Restaurants res ON rev.RestaurantId = res.RestaurantId "
            "INNER JOIN RestaurantReviewer.Users u ON rev.UserId = u.UserId "
            "ORDER BY rev.`Date` DESC"
        )
        reviews = cur.fetchall()
    except Exception as e:
        print(f"Error occurred: {e}")
        return jsonify({"error": str(e)}), 500
    finally:
        cur.close()
        connection.close()
    return jsonify(reviews)

@app.get("/api/reviews/<int:review_id>")
def get_review_by_id(review_id):
    connection = get_connection()
    cur = connection.cursor(dictionary=True)

    try:
        cur.execute(
            "SELECT ReviewId AS review_id, RestaurantId AS restaurant_id, "
            "       UserId AS user_id, Rating AS rating, "
            "       CAST(`Date` AS CHAR) AS visit_date, "
            "       SpentPerPerson AS spend_per_person "
            "FROM RestaurantReviewer.Reviews WHERE ReviewId = %s", 
            (review_id,)
        )
        review = cur.fetchone()
        if review is None:
            return jsonify({"error": "Review not found"}), 404
    except Exception as e:
        print(f"Error occurred: {e}")
        return jsonify({"error": str(e)}), 500
    finally:
        cur.close()
        connection.close()
    return jsonify(review)

@app.post("/api/reviews")
def create_review():
    connection = get_connection()
    cur = connection.cursor(dictionary=True)

    try:
        data = request.get_json()
        restaurant_id = data.get("restaurant_id")
        user_id = data.get("user_id")
        rating = data.get("rating")
        date = data.get("visit_date")
        spent_per_person = data.get("spend_per_person")

        cur.execute(
            "INSERT INTO RestaurantReviewer.Reviews "
            "(RestaurantId, UserId, Rating, `Date`, SpentPerPerson) "
            "VALUES (%s, %s, %s, %s, %s)",
            (restaurant_id, user_id, rating, date, spent_per_person)
        )
        connection.commit()
        new_review_id = cur.lastrowid
    except Exception as e:
        print(f"Error occurred: {e}")
        connection.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        cur.close()
        connection.close()
    return jsonify({"message": "Review created", "ReviewId": new_review_id}), 201

@app.put("/api/reviews/<int:review_id>")
def update_review(review_id):
    connection = get_connection()
    cur = connection.cursor(dictionary=True)

    try:
        data = request.get_json()
        restaurant_id = data.get("restaurant_id")
        user_id = data.get("user_id")
        rating = data.get("rating")
        date = data.get("visit_date")
        spent_per_person = data.get("spend_per_person")

        cur.execute(
            "UPDATE RestaurantReviewer.Reviews "
            "SET RestaurantId = %s, UserId = %s, Rating = %s, `Date` = %s, SpentPerPerson = %s "
            "WHERE ReviewId = %s",
            (restaurant_id, user_id, rating, date, spent_per_person, review_id)
        )
        connection.commit()
        if cur.rowcount == 0:
            return jsonify({"error": "Review not found"}), 404
    except Exception as e:
        print(f"Error occurred: {e}")
        connection.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        cur.close()
        connection.close()
    return jsonify({"message": "Review updated"}), 200

@app.delete("/api/reviews/<int:review_id>")
def delete_review(review_id):
    connection = get_connection()
    cur = connection.cursor(dictionary=True)

    try:
        cur.execute(
            "DELETE FROM RestaurantReviewer.Reviews WHERE ReviewId = %s", (review_id,)
        )
        connection.commit()
        if cur.rowcount == 0:
            return jsonify({"error": "Review not found"}), 404
    except Exception as e:
        print(f"Error occurred: {e}")
        connection.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        cur.close()
        connection.close()
    return jsonify({"message": "Review deleted"}), 200

@app.get("/api/lookups")
def get_lookups():
    connection = get_connection()
    cur = connection.cursor(dictionary=True)
    try:
        cur.execute("SELECT RestaurantId AS restaurant_id, Name AS name "
                    "FROM RestaurantReviewer.Restaurants ORDER BY Name")
        restaurants = cur.fetchall()
        cur.execute("SELECT UserId AS user_id, Username AS username "
                    "FROM RestaurantReviewer.Users ORDER BY Username")
        users = cur.fetchall()
        cur.execute("SELECT CuisineId AS cuisine_id, Name AS name "
                    "FROM RestaurantReviewer.Cuisines ORDER BY Name")
        cuisines = cur.fetchall()
    except Exception as e:
        print(f"Error occurred: {e}")
        return jsonify({"error": str(e)}), 500
    finally:
        cur.close()
        connection.close()
    return jsonify({"restaurants": restaurants, "users": users, "cuisines": cuisines})

@app.get("/api/report")
def report():
    a = request.args

    #build where queries based on request params, applied to each row
    where, params = [], []
    if a.get("from"):
        where.append("rev.`Date` >= %s")
        params.append(a["from"])
    if a.get("to"):
        where.append("rev.`Date` <= %s")
        params.append(a["to"])
    if a.get("cuisine_id"):
        where.append("res.CuisineId = %s")
        params.append(a["cuisine_id"])
    if a.get("user_id"):
        where.append("rev.UserId = %s")
        params.append(a["user_id"])
    if a.get("restaurant_id"):
        where.append("rev.RestaurantId = %s")
        params.append(a["restaurant_id"])
    where_sql = ("WHERE " + " AND ".join(where)) if where else ""

    #build having queries, applied to grouped rows
    having, hparams = [], []
    if a.get("min_avg"):
        having.append("AVG(rev.Rating) >= %s")
        hparams.append(a["min_avg"])
    if a.get("min_reviews"):
        having.append("COUNT(*) >= %s")
        hparams.append(a["min_reviews"])
    having_sql = ("HAVING " + " AND ".join(having)) if having else ""

    #user input never goes directly into the SQL string
    sort_col = {
        "avg_rating": "avg_rating",
        "review_count": "review_count",
        "avg_spend": "avg_spend",
        "restaurant": "restaurant",
    }.get(a.get("sort"), "avg_rating")
    sort_dir = "ASC" if a.get("dir") == "asc" else "DESC"

    #build final query with the where + having clauses added in
    grouped_sql = f"""
        SELECT res.RestaurantId AS restaurant_id,
               res.Name AS restaurant,
               c.Name AS cuisine,
               COUNT(*) AS review_count,
               AVG(rev.Rating) AS avg_rating,
               AVG(rev.SpentPerPerson) AS avg_spend,
               SUM(rev.Rating) AS rating_sum,
               SUM(rev.Rating >= 4) AS high_count,
               SUM(rev.SpentPerPerson) AS spend_sum,
               COUNT(rev.SpentPerPerson) AS spend_n
        FROM RestaurantReviewer.Reviews rev
        INNER JOIN RestaurantReviewer.Restaurants res ON rev.RestaurantId = res.RestaurantId
        INNER JOIN RestaurantReviewer.Cuisines c ON res.CuisineId = c.CuisineId
        {where_sql}
        GROUP BY res.RestaurantId, res.Name, c.Name
        {having_sql}
    """

    #for building the table
    table_sql = f"""
        SELECT restaurant_id, restaurant, cuisine, review_count,
               ROUND(avg_rating, 2) AS avg_rating,
               ROUND(avg_spend, 2) AS avg_spend
        FROM ({grouped_sql}) g
        ORDER BY {sort_col} {sort_dir}
    """

    #summary stats for each summary block
    summary_sql = f"""
        SELECT COUNT(*) AS restaurants_covered,
               COALESCE(SUM(review_count), 0) AS total_reviews,
               ROUND(SUM(rating_sum) / SUM(review_count), 2) AS avg_rating,
               ROUND(SUM(spend_sum) / NULLIF(SUM(spend_n), 0), 2) AS avg_spend,
               ROUND(100 * SUM(high_count) / SUM(review_count), 1) AS pct_4plus
        FROM ({grouped_sql}) g
    """

    connection = get_connection()
    cur = connection.cursor(dictionary=True)
    try:
        connection.start_transaction(isolation_level="REPEATABLE READ", readonly=True)
        cur.execute(table_sql, params + hparams)
        rows = cur.fetchall()
        cur.execute(summary_sql, params + hparams)
        summary = cur.fetchone()
        connection.commit()
    except Exception as e:
        print(f"Error occurred: {e}")
        connection.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        cur.close()
        connection.close()
    return jsonify({"summary": summary, "restaurants": rows})

if __name__ == "__main__":
    app.run(debug=False, port=5000)