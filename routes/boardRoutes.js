//express 모듈 불러오기
const express = require('express');
//라우터 생성
const router = express.Router();
//미들웨어
const loginCheck = (req,res,next) => {
    if(!req.session.userid) {
        return res.redirect('/users/login');
    }
    next();
}
//라우팅 설정
router.route('/write')
.get(loginCheck, (req,res)=>{
    res.render('write');
})
.post(loginCheck, async(req,res)=> {
//post data 가져오기
    //const {userid, title, content} = req.body;
    const {title, content} = req.body;
    const userid = req.session.userid;
    if (!userid||!title||!content) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    //mysql 연결 불러오기
    let dbConn = require('../db/dbConnect');
  //글 등록
    try{
        let sql = `insert into board values(NULL, '${userid}', '${title}', '${content}', 0, now(),'')`;
        let [results] = await dbConn.query(sql);
        console.log('글쓰기 성공:', results);
        //return res.render('write_res', {error:false});
        return res.redirect('/board/list');
    } catch(err){
        console.error('쿼리 실행 오류:', err);
        return res.status(400).send('쿼리 실행 오류');
    }
});

//리스트 페이지
router.route('/list{/*page}') //선택적 파라메터로 page 값 받기
.get(loginCheck, async (req,res)=> {
    let page = req.params.page || 0; //page 가 없으면 0
    // db 연결
    let dbConn = require('../db/dbConnect');
    //전체 글의 수 확인
    let totalCount = 0; //전체 글 수
    let pageCount = 5; //페이지당 글 수
    let totalPage = 0; //전체 페이지 수
    let offset = 0; //페이지의 첫 글의 위치
    try{
        let sql = 'select count(*) as cnt from board'; //전체 레코드 수 조회
        let [results] = await dbConn.query(sql);
        totalCount = results[0].cnt;
        totalPage = Math.ceil(totalCount/pageCount);
        if(page<0) page = 0;
        if(page >= totalPage) page = totalPage-1;
        offset = page * pageCount; 
    } catch (err) {
        console.error('전체 글 개수 조회 오류:', err);
        return res.status(400).send('게시판 목록 조회 오류');
    }
    //해당 페이지의 글 목록 조회
    try{
        //let sql = `select * from board order by idx desc limit ${offset}, ${pageCount}`;
        let sql = `select idx, userid, title, reg_date, hit from board order by idx desc limit ${offset}, ${pageCount}`;
        let [rows] = await dbConn.query(sql);
        return res.render('list', {rows: rows, page: page, totalPage: totalPage});
    } catch (err){
        console.error(`${page} 페이지 글목록 조회 오류:`, err);
        return res.status(400).send('게시판 목록 조회 오류');
    }
});

//글보기
router.route('/view/:idx{/:page}') //선택적 파라메터로 page 값 받기
.get(loginCheck, async (req,res)=>{
    //글번호 파라메터 받기
    let idx = req.params.idx;
    let page = req.params.page || 0; //page 가 없으면 0

    //db 연결
    let dbConn = require('../db/dbConnect');

    function n12br(Str){
        if(typeof Str !== 'string') return '';
        return Str.replace(/\n/g, '<br>');
    }
    try{
        //해당 글 불러오기
        let sql = `select * from board where idx=${idx}`;
        let [rows] = await dbConn.query(sql);
        if(rows.length == 0) return res.status(404).send('글이 존재하지 않습니다.');
         // 작성자 아닌 경우 조회수 증가
         if (rows[0].userid != req.session.userid) {
            let sql = `update board set hit=hit+1 where idx=${idx}`;
            await dbConn.query(sql)
            rows[0].hit += 1; // 조회수 증가
        }
        //개행 저리
        rows[0].content = n12br(rows[0].content);
        return res.render('view', {row: rows[0], page: page});
        } catch(err) {
            console.error(`${idx} 번호글 조회 오류:`, err);
            res.status(400).send('글 조회 오류');
        }
    });

//글 수정
router.route('/edit/:idx')
.get(loginCheck, async (req,res)=>{
    let idx = req.params.idx;
//글 조회
//db 연
    let dbConn = require('../db/dbConnect');
    try{
        let sql = `select * from board where idx=${idx}`;
        let [rows] = await dbConn.query(sql);
        if(rows.length == 0) return res.status(404).send('글이 존재하지 않습니다.');
        
        //작성자만 수정 삭제 가능
        if (rows[0].userid != req.session.userid) {
            return res.status(403).send('작성자만 수정할 수 있습니다.');
        }
       return res.render('edit', {row: rows[0]});
    
    } catch(err) {
        console.error(`${idx} 번호글 조회 오류:`, err);
        res.status(400).send('글 조회 오류');
    }
})
.post(loginCheck, async (req,res)=>{
    let idx = req.params.idx;
    //post data 가져오기
    let {userid, title, content} = req.body;
    if(!userid || !title || !content) {
        return res.status(400).send('필수값이 입력되지 않았습니다.');
    }
    //db 연결
    let dbConn = require('../db/dbConnect');
    try{
        //글 수정 쿼리
        let sql = `update board set title='${title}', content='${content}' where idx=${idx}`;
        let [results] = await dbConn.query(sql);
        
    //    return res.render('edit_res', {error:false});
    return res.redirect('/board/list');
    } catch(err){
        console.error('update 쿼리 오류:', err);
        return res.render('edit_res', {error:true});
    }
});

//글 삭제
router.route('/delete/:idx')
.get(loginCheck, async(req,res)=>{
    let idx = req.params.idx;
    let dbConn = require('../db/dbConnect');
    //작성자만 삭제 가능
    try{
        let sql = `select * from board where idx=${idx}`;
        let [rows] = await dbConn.query(sql);
        if(rows.length == 0) return res.status(404).send('글이 존재하지 않습니다.');
        if (rows[0].userid != req.session.userid) {
            return res.status(403).send('작성자만 삭제할 수 있습니다.');
        }
    } catch(err){
        console.error('글 삭제 권한 오류:', err);
        return res.status(400).send('글 조회 오류');
    }
    return res.render('del', {idx: idx});
})
.post(loginCheck, async (req,res)=>{
    let idx = req.params.idx;
    //db 연결
    let dbConn = require('../db/dbConnect');
    try{
        let sql = `select * from board where idx=${idx}`;
        let [rows] = await dbConn.query(sql);
        if(rows.length == 0) return res.status(404).send('글이 존재하지 않습니다.');
        if (rows[0].userid != req.session.userid) {
            return res.status(403).send('작성자만 삭제할 수 있습니다.');
        }
     sql = `delete from board where idx=${idx}`;
     let [results] = await dbConn.query(sql);
    // return res.render('del_res', {error:false}); 
    return res.redirect('/board/list');
    } catch(err){
     console.error('delete 쿼리 오류:', err);
     return res.render('del_res', {error:true});
    
    }
});

//모듈 내보내기
module.exports = router;
